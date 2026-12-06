/** Only the pinned icon kit is built against this bridge, inside the opaque
 * preview. Do not bundle a second React instance or resolve uploaded imports. */
const React = QUINE_LIBRARIES.react;
export default React;
export const { forwardRef, createElement } = React;
