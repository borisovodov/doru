import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { AttachmentRow, RowList } from '../src/patterns/row-list/RowList';
import { renderUi } from '../../../test/ui/harness';

describe('RowList', () => {
  it('renders one bordered row with actions and expanded details', () => {
    renderUi(
      <RowList>
        <AttachmentRow value="First note" actions={<button type="button">Edit</button>}>
          <p>Expanded details</p>
        </AttachmentRow>
        <AttachmentRow value="Second note" />
      </RowList>,
    );

    const rows = screen.getAllByRole('listitem');
    expect(rows).toHaveLength(2);
    expect(rows[0]).toHaveTextContent('First note');
    expect(rows[0]).toHaveTextContent('Expanded details');
    expect(screen.getByRole('button', { name: 'Edit' })).toBeInTheDocument();
    expect(rows[1]).toHaveTextContent('Second note');
  });
});
