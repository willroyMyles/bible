/** Select Scripture by visible text offsets, including text inside inline study links. */
export function scriptureSelection(
  anchorVerse: number,
  anchorOffset: number,
  focusVerse: number,
  focusOffset: number
) {
  return `(() => {
    const point = (verse, offset) => {
      const walker = document.createTreeWalker(document.querySelector('#verse-' + verse + ' .study-verse-text'), NodeFilter.SHOW_TEXT);
      let node;
      while ((node = walker.nextNode())) {
        if (offset <= node.textContent.length) return [node, offset];
        offset -= node.textContent.length;
      }
      throw new Error('Selection offset exceeds Scripture text');
    };
    window.getSelection().setBaseAndExtent(...point(${anchorVerse}, ${anchorOffset}), ...point(${focusVerse}, ${focusOffset}));
  })()`
}
