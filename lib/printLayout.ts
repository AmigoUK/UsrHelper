// Fit A4 and Letter at 100% with room for the caption and browser margins.
// Short, narrow screenshots should not expand into dozens of printed pages.
export function printSlices(width: number, height: number) {
  const reference = Math.max(width, 900);
  const count = Math.ceil(height / reference);
  return Array.from({ length: count }, (_, index) => {
    const start = Math.floor(index * height / count);
    const end = Math.floor((index + 1) * height / count);
    return { start, height: end - start, fraction: width / reference };
  });
}
