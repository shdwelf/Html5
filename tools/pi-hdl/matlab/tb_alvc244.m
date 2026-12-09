function tb_alvc244()
% MATLAB/Octave-compatible functional test. NOT yet a licensed-tool receipt.
% Golden numeric CSV is generated independently from the two-group truth table.
here = fileparts(mfilename('fullpath'));
vectors = dlmread(fullfile(here, '..', 'generated', 'truth-vectors.csv'), ',', 1, 0);
assert(isequal(size(vectors), [1024, 4]));
for row = 1:size(vectors, 1)
    a = bitget(uint16(vectors(row, 1)), 1:8) ~= 0;
    oe1_n = logical(vectors(row, 2));
    oe2_n = logical(vectors(row, 3));
    [data, drive] = alvc244_ref(a, oe1_n, oe2_n);
    mask = sum(double(drive) .* 2.^(0:7));
    assert(isequal(data, a));
    assert(mask == vectors(row, 4));
end
for lane = 1:18
    a = false(1, 18);
    a(lane) = true;
    [data, drive] = blueberry_vga_ref(a);
    assert(isequal(data, a));
    assert(all(drive));
end
fprintf('1024 primitive truth vectors and 18 board walking-one vectors passed.\n');
end
