/** Lines with two spaces between their columns. The last column stays as it is. */
export const alignColumns = (rows: string[][]) =>
  rows.map((row) =>
    row
      .map((cell, column) => {
        if (column === row.length - 1) {
          return cell;
        }

        const widths = rows.flatMap((other) =>
          other.slice(column, column + 1).map(({ length }) => length),
        );

        return cell.padEnd(Math.max(...widths));
      })
      .join("  "),
  );
