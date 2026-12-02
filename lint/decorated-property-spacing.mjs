export default {
  meta: {
    type: 'layout',
    fixable: 'whitespace',
    schema: [],
    messages: {
      separateDecorator: 'Put each property decorator on its own line.',
      blankLine: 'Leave a blank line between consecutive decorated properties.'
    }
  },
  create(context) {
    const { sourceCode } = context;

    const checkProperty = (node) => {
      const decorators = node.decorators ?? [];
      if (decorators.length === 0) return;

      const first = decorators[0];
      const line = sourceCode.lines[first.loc.start.line - 1];
      const indent = line.match(/^\s*/u)[0];
      const newline = sourceCode.text.includes('\r\n') ? '\r\n' : '\n';

      for (const decorator of decorators) {
        const next = sourceCode.getTokenAfter(decorator);
        if (decorator.loc.end.line !== next.loc.start.line) continue;

        const gap = [decorator.range[1], next.range[0]];
        const hasComment = sourceCode.text.slice(...gap).trim().length > 0;
        context.report({
          node: decorator,
          messageId: 'separateDecorator',
          fix: (fixer) =>
            hasComment
              ? fixer.insertTextBefore(next, newline + indent)
              : fixer.replaceTextRange(gap, newline + indent)
        });
      }

      const members = node.parent.body;
      const previous = members[members.indexOf(node) - 1];
      if (!previous?.decorators?.length || previous.type !== node.type) return;

      const comments = sourceCode.getCommentsBefore(first);
      const leading =
        comments.find(
          (comment) => comment.loc.start.line > previous.loc.end.line
        ) ?? first;
      const lineGap = leading.loc.start.line - previous.loc.end.line;
      if (lineGap > 1) return;

      context.report({
        node: first,
        messageId: 'blankLine',
        fix: (fixer) =>
          lineGap === 1
            ? fixer.insertTextBeforeRange(
                [leading.range[0] - leading.loc.start.column, leading.range[0]],
                newline
              )
            : fixer.insertTextBefore(leading, newline + newline + indent)
      });
    };

    return { PropertyDefinition: checkProperty };
  }
};
