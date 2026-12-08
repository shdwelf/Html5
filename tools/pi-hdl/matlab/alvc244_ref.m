function [y_data, y_drive] = alvc244_ref(a, oe1_n, oe2_n)
%#codegen
% Original Boolean model, NOT an analog/voltage/delay or proprietary IC model.
% a(1:4) = 1A1..1A4, a(5:8) = 2A1..2A4; first array element is RTL bit 0.
% Disabled outputs use y_drive=false, not a fabricated MATLAB high-Z value.
assert(islogical(a) && isequal(size(a), [1, 8]));
assert(islogical(oe1_n) && isscalar(oe1_n));
assert(islogical(oe2_n) && isscalar(oe2_n));
y_data = a;
y_drive = false(1, 8);
for k = 1:4
    y_drive(k) = ~oe1_n;
    y_drive(k + 4) = ~oe2_n;
end
end
