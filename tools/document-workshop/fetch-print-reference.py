#!/usr/bin/env python3
"""Download one fixed 1895 imposition reference, NOT DOS/game installers.
For an ordinary-network runner. No credentials, mirrors or access bypass.
Downloaded bytes stay outside Git; retain the PDF and receipt as an artifact.
"""
import argparse
import hashlib
import json
from pathlib import Path
from urllib.parse import urlsplit
from urllib.request import Request, urlopen

ITEM = 'hintsonimpositio00will'
NAME = ITEM + '.pdf'
SIZE = 3988335
SHA1 = 'fda3e089a8b3200fcea4ae13f6e10fb106f4d498'
URL = 'https://archive.org/download/' + ITEM + '/' + NAME
METADATA = 'https://archive.org/metadata/' + ITEM


def read_url(url, maximum):
    request = Request(url, headers={'User-Agent':'Html5-document-workshop/1 (bounded historical printing reference)'})
    with urlopen(request, timeout=90) as response:
        final = urlsplit(response.geturl())
        if final.scheme != 'https' or not (final.hostname == 'archive.org' or
                                            final.hostname.endswith('.archive.org')):
            raise ValueError('unexpected download redirect')
        if int(response.headers.get('Content-Length', '0')) > maximum:
            raise ValueError('declared response exceeds bound')
        data = response.read(maximum+1)
    if len(data) > maximum:
        raise ValueError('response exceeds bound')
    return data


def validate_metadata(meta):
    md = meta.get('metadata', {})
    restricted = md.get('access-restricted-item', False)
    if str(restricted).lower() in ('true', '1') or 'stream_only' in md.get('collection', []):
        raise ValueError('archive access restriction; no bypass')
    if md.get('identifier') != ITEM or md.get('date') != '1895':
        raise ValueError('unexpected reference identity/date')
    record = next((f for f in meta.get('files', []) if f.get('name') == NAME), None)
    if not record or int(record.get('size', 0)) != SIZE or record.get('sha1') != SHA1:
        raise ValueError('archive metadata no longer matches reviewed size/digest')


def validate_pdf(data):
    if len(data) != SIZE or hashlib.sha1(data).hexdigest() != SHA1 or not data.startswith(b'%PDF-'):
        raise ValueError('PDF identity mismatch (size/header/digest)')


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--output', type=Path, default=Path('.cache/document-workshop/print-reference'))
    args = p.parse_args()
    meta = json.loads(read_url(METADATA, 1024*1024))
    validate_metadata(meta)
    data = read_url(URL, 8*1024*1024)
    validate_pdf(data)
    args.output.mkdir(parents=True, exist_ok=True)
    (args.output / NAME).write_bytes(data)
    receipt = {'schema':'printing-reference/1', 'title':'Hints on imposition',
               'creator':'Tom Burton Williams', 'publicationYear':1895,
               'source':URL, 'metadata':METADATA, 'file':NAME,
               'bytes':len(data), 'sha1':SHA1, 'sha256':hashlib.sha256(data).hexdigest(),
               'rightsAssessment':'Historical 1895 work; verify applicable local law. Archive availability is not a new worldwide license.',
               'scope':'Downloaded historical guide with book-form diagrams, not a modern printer-driver template or tested duplex preset.'}
    (args.output / 'receipt.json').write_text(json.dumps(receipt, indent=2)+'\n')
    print(json.dumps(receipt, indent=2))


if __name__ == '__main__':
    main()
