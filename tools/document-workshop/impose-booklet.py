#!/usr/bin/env python3
"""Impose ONE authorized local static PDF as 2-up saddle-stitch signatures.
POSIX host CLI, not an in-browser converter, driver, OCR or physical-print test.
No network, passwords, arbitrary commands, source attachments or game inputs.
"""
import argparse
from hashlib import sha256
from io import BytesIO
import json
import math
import os
from pathlib import Path
import shutil
import stat
import subprocess
import sys

MAX_INPUT = 16 * 1024 * 1024
MAX_OUTPUT = 32 * 1024 * 1024
MAX_PAGES = 64
MAX_OBJECTS = 20000
MAX_STREAM = 8 * 1024 * 1024
MAX_DECODED = 64 * 1024 * 1024
PAPERS = {'letter': (792.0, 612.0), 'a4': (297 * 72 / 25.4, 210 * 72 / 25.4)}
MARGIN = 18.0
GUTTER = 12.0
REQUIRED_PYPDF = '7.2.0'


def signature_plan(pages, signature=16, binding='left'):
    if type(pages) is not int or not 1 <= pages <= MAX_PAGES or signature not in (8, 16) or binding not in ('left', 'right'):
        raise ValueError('Require 1–64 source pages, 8- or 16-page signatures and left/right binding')
    faces = []
    for offset in range(0, pages, signature):
        actual = min(signature, pages - offset)
        padded = ((actual + 3) // 4) * 4
        def number(n):
            return offset + n if n <= actual else None
        for sheet in range(padded // 4):
            for side, pair in [('front', (padded - 2 * sheet, 1 + 2 * sheet)),
                               ('back', (2 + 2 * sheet, padded - 1 - 2 * sheet))]:
                faces.append({'signature': offset // signature + 1, 'sheet': sheet + 1,
                              'side': side, 'pages': [number(n) for n in (pair if binding == 'left' else reversed(pair))]})
    return faces


def read_input(path):
    # O_NOFOLLOW + fstat prevent symlink/FIFO/device input and pre-read oversize.
    fd = os.open(path, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK)
    with os.fdopen(fd, 'rb') as source:
        info = os.fstat(source.fileno())
        if not stat.S_ISREG(info.st_mode) or not 1 <= info.st_size <= MAX_INPUT:
            raise ValueError('Input must be a regular, non-symlink PDF of at most 16 MiB')
        data = source.read(MAX_INPUT + 1)
    if len(data) != info.st_size or not data.startswith(b'%PDF-'):
        raise ValueError('Input length/header changed or is not PDF')
    return data


def check_static_graph(reader):
    """Conservative supported-subset gate, NOT a malicious-PDF safety audit.
    Refuse interactions, external streams, attachments and forms rather than
    silently flattening them. Bound the decoded stream/object graph as well.
    """
    from pypdf.generic import ArrayObject, DictionaryObject, IndirectObject, StreamObject
    refused = {'/OpenAction', '/AA', '/A', '/JS', '/JavaScript', '/AcroForm', '/XFA',
               '/Annots', '/EmbeddedFiles', '/EF', '/AF', '/Collection', '/URI',
               '/RichMediaContent', '/RichMediaSettings', '/3DD', '/Movie', '/Sound'}
    seen = set()
    stack = [(reader.trailer['/Root'], 0)]
    decoded = 0
    while stack:
        obj, depth = stack.pop()
        key = ('ref', obj.idnum, obj.generation) if isinstance(obj, IndirectObject) else ('obj', id(obj))
        if key in seen:
            continue
        seen.add(key)
        if depth > 64 or len(seen) > MAX_OBJECTS:
            raise ValueError('PDF object/depth bound exceeded')
        if isinstance(obj, IndirectObject):
            stack.append((obj.get_object(), depth + 1))
        elif isinstance(obj, DictionaryObject):
            if refused.intersection(obj) or obj.get('/Type') in ('/Filespec', '/Sig') or obj.get('/S') in ('/Launch', '/JavaScript', '/GoToR', '/SubmitForm', '/ImportData', '/Rendition'):
                raise ValueError('Interactive/action/attachment/form PDF is outside the static booklet subset')
            if isinstance(obj, StreamObject):
                if {'/F', '/FFilter', '/FDecodeParms'}.intersection(obj):
                    raise ValueError('External PDF stream refused')
                size = len(obj.get_data())
                decoded += size
                if size > MAX_STREAM or decoded > MAX_DECODED:
                    raise ValueError('PDF decoded-stream bound exceeded')
            stack.extend((v, depth + 1) for v in obj.values())
        elif isinstance(obj, ArrayObject):
            stack.extend((v, depth + 1) for v in obj)


def checked_box(page):
    box = page.cropbox
    values = [float(v) for v in box]
    unit = float(page.user_unit)
    if not all(math.isfinite(v) for v in values + [unit]) or not 0 < unit <= 100:
        raise ValueError('Invalid PDF page units/box')
    left, bottom, right, top = values
    if not 1 <= (right - left) * unit <= 14400 or not 1 <= (top - bottom) * unit <= 14400:
        raise ValueError('PDF CropBox must have positive bounded physical dimensions')
    # Do not claim support for odd clipping regions outside the physical sheet.
    media = [float(v) for v in page.mediabox]
    if not all(math.isfinite(v) for v in media) or not (media[0] <= left < right <= media[2] and media[1] <= bottom < top <= media[3]):
        raise ValueError('CropBox must be inside MediaBox')
    return values, unit


def impose_pdf(data, paper='letter', signature=16, binding='left'):
    import pypdf
    if pypdf.__version__ != REQUIRED_PYPDF:
        raise ValueError('Install the exact hash-pinned tools/document-workshop/requirements.txt')
    # Context-local public parser limits; do not mutate library globals or
    # permit its optional native JBIG2 helper. The worker adds OS ceilings.
    with pypdf.apply_configuration(
        disable_legacy_handling=True, jbig2dec_binary=None,
        maximum_declared_stream_length=MAX_STREAM,
        array_based_stream_maximum_output_length=MAX_STREAM,
        zlib_maximum_output_length=MAX_STREAM, lzw_maximum_output_length=MAX_STREAM,
        run_length_maximum_output_length=MAX_STREAM, brotli_maximum_output_length=MAX_STREAM,
        jbig2_maximum_output_length=MAX_STREAM, image_maximum_buffer_size=MAX_STREAM,
        stream_decoding_work_maximum_length=MAX_DECODED,
        array_maximum_element_count=MAX_OBJECTS, dictionary_maximum_element_count=MAX_OBJECTS,
        page_tree_maximum_entries=MAX_PAGES * 4, page_tree_maximum_depth=32,
        page_tree_maximum_page_entries=MAX_OBJECTS,
    ):
        try:
            return _impose_pdf(data, paper, signature, binding)
        except pypdf.errors.PyPdfError as error:
            # Do not echo document-supplied object names/text as diagnostics.
            raise ValueError(f'Static PDF parser/bounds refusal ({type(error).__name__})') from None


def _impose_pdf(data, paper, signature, binding):
    from pypdf import PdfReader, PdfWriter, Transformation
    from pypdf.generic import ArrayObject, ByteStringObject
    if paper not in PAPERS or not 1 <= len(data) <= MAX_INPUT or not data.startswith(b'%PDF-'):
        raise ValueError('Invalid paper/input bounds')
    reader = PdfReader(BytesIO(data), strict=True, root_object_recovery_limit=MAX_OBJECTS,
                       xref_stream_maximum_entries=MAX_OBJECTS, xref_rebuild_maximum_entries=MAX_OBJECTS)
    if reader.is_encrypted:
        raise ValueError('Encrypted PDF refused; no password or decryption route')
    count = len(reader.pages)
    faces = signature_plan(count, signature, binding)
    check_static_graph(reader)
    pages = []
    # pypdf 7 requires a writer-owned page when normalizing rotation/content.
    # A separate staging writer clones pages only; never clone the source
    # catalog/metadata or modify reader-owned pages behind the caller's back.
    staging = PdfWriter()
    for source_page in reader.pages:
        checked_box(source_page)
        rotation = float(source_page.get('/Rotate', 0))
        if not math.isfinite(rotation) or rotation % 90:
            raise ValueError('Only orthogonal page rotation is supported')
        page = staging.add_page(source_page)
        page.transfer_rotation_to_content()
        box, unit = checked_box(page)
        pages.append((page, box, unit))
    width, height = PAPERS[paper]
    cell_w = (width - 2 * MARGIN - GUTTER) / 2
    cell_h = height - 2 * MARGIN
    writer = PdfWriter()
    for face in faces:
        target = writer.add_blank_page(width=width, height=height)
        face['placements'] = []
        for slot, number in enumerate(face['pages']):
            if number is None:
                face['placements'].append(None)
                continue
            page, (left, bottom, right, top), unit = pages[number - 1]
            # Fit without aspect distortion or automatic enlargement. /UserUnit
            # affects the physical no-upscale ceiling; output units are points.
            scale = min(unit, cell_w / (right - left), cell_h / (top - bottom))
            x = MARGIN + slot * (cell_w + GUTTER) + (cell_w - (right - left) * scale) / 2
            y = MARGIN + (cell_h - (top - bottom) * scale) / 2
            transform = Transformation((scale, 0, 0, scale, x - left * scale, y - bottom * scale))
            target.merge_transformed_page(page, transform, expand=False)
            face['placements'].append({'sourcePage': number, 'slot': slot,
                                       'scale': scale, 'x': x, 'y': y,
                                       'width': (right - left) * scale, 'height': (top - bottom) * scale})
    writer.add_metadata({'/Title': 'Local 2-up saddle-stitch booklet', '/Producer': f'Html5 booklet tool / pypdf {REQUIRED_PYPDF}'})
    ident = sha256(data + f'{paper}/{signature}/{binding}'.encode('ascii')).digest()[:16]
    writer._ID = ArrayObject([ByteStringObject(ident), ByteStringObject(ident)])
    stream = BytesIO()
    writer.write(stream)
    output = stream.getvalue()
    if not 1 <= len(output) <= MAX_OUTPUT:
        raise ValueError('Output exceeds 32 MiB')
    receipt = {'schema': 'local-booklet-imposition/2', 'pypdf': REQUIRED_PYPDF,
               'source': {'bytes': len(data), 'sha256': sha256(data).hexdigest(), 'pages': count},
               'output': {'file': 'booklet.pdf', 'bytes': len(output), 'sha256': sha256(output).hexdigest(), 'faces': len(faces)},
               'paper': paper, 'binding': binding, 'pageSizePoints': [width, height], 'signatureMaxPages': signature,
               'blankSlots': sum(n is None for face in faces for n in face['pages']),
               'marginPoints': MARGIN, 'gutterPoints': GUTTER, 'autoUpscale': False,
               'scope': 'Static local PDF vector imposition, left- or right-bound saddle stitch. Right binding mirrors page-slot pairs only; no bidi/text reshaping, reflow or source-page reversal. New document; source metadata, outlines and document-level features are not preserved. No OCR, DRM removal, archival/accessibility fidelity or malicious-PDF safety certification.',
               'print': 'Print landscape at actual size, in face order, duplex short edge as an initial trial only. No second booklet mode. Nest sheets within EACH signature; physically proof scale/orientation/page order. Creep, trim, binding compensation and physical acceptance are not implemented.'}
    return output, {'schema': 'booklet-face-order/2', 'binding': binding, 'faces': faces}, receipt


def worker(args):
    import resource
    # Apply limits before importing the PDF parser or reading any source bytes.
    resource.setrlimit(resource.RLIMIT_AS, (1024 ** 3, 1024 ** 3))
    resource.setrlimit(resource.RLIMIT_CPU, (50, 55))
    resource.setrlimit(resource.RLIMIT_FSIZE, (MAX_OUTPUT + 1024 ** 2,) * 2)
    resource.setrlimit(resource.RLIMIT_CORE, (0, 0))
    data = read_input(args.input)
    output, order, receipt = impose_pdf(data, args.paper, args.signature, args.binding)
    # Output folder was newly created by the parent; never overwrite a file.
    for name, content in [('booklet.pdf', output), ('page-order.json', (json.dumps(order, indent=2) + '\n').encode()),
                          ('receipt.json', (json.dumps(receipt, indent=2) + '\n').encode())]:
        with (args.output / name).open('xb') as file:
            file.write(content)
    print(json.dumps(receipt))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('input', type=Path, help='local authorized PDF, not a URL')
    parser.add_argument('--output', type=Path, required=True, help='NEW local directory; existing paths refused')
    parser.add_argument('--paper', choices=PAPERS, default='letter')
    parser.add_argument('--signature', choices=(8, 16), type=int, default=16)
    parser.add_argument('--binding', choices=('left', 'right'), default='left',
                        help='spine side; right mirrors page-slot pairs, NOT source text/bidi layout')
    parser.add_argument('--worker', action='store_true', help=argparse.SUPPRESS)
    args = parser.parse_args()
    if os.name != 'posix' or not hasattr(os, 'O_NOFOLLOW'):
        parser.error('POSIX resource limits/O_NOFOLLOW are required; this is not a browser or Windows driver')
    args.input = args.input.absolute()
    args.output = args.output.absolute()
    if args.worker:
        worker(args)
        return
    # Validate paths before creating output. Do not parse the PDF in the parent.
    read_input(args.input)
    args.output.mkdir(mode=0o700, parents=False, exist_ok=False)
    try:
        result = subprocess.run([sys.executable, str(Path(__file__).resolve()), str(args.input),
                                 '--output', str(args.output), '--paper', args.paper,
                                 '--signature', str(args.signature), '--binding', args.binding, '--worker'],
                                capture_output=True, text=True, timeout=60)
        if result.returncode:
            raise ValueError('PDF refused or bounded worker failed; no output retained.\n' + result.stderr[-2400:])
        print(result.stdout, end='')
    except BaseException:
        # Only remove the exact NEW directory we just created, never the input
        # or a pre-existing directory; its private mode excludes other users.
        shutil.rmtree(args.output)
        raise


if __name__ == '__main__':
    try:
        main()
    except (OSError, ValueError, subprocess.TimeoutExpired) as error:
        print('booklet: ' + str(error), file=sys.stderr)
        raise SystemExit(1)
