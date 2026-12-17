import type { PersonalDetailsDto } from '@matz/shared';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { PersonalDetailsCard, maskCnic } from './PersonalDetailsCard';

const FULL: PersonalDetailsDto = {
  employeeCode: 'EMP03',
  cnic: '35202-1234567-1',
  phone: '0300-1234567',
  currentAddress: 'House 12, Street 4, G-9/2, Islamabad',
  permanentAddress: 'House 7, Mall Road, Lahore',
  dateOfBirth: '1995-04-23',
};

const value = (label: string) =>
  within(screen.getByRole('term', { name: label }).parentElement!).getByRole('definition');

describe('personal details, to read (DEC-086)', () => {
  it('lists the ID, CNIC, number, addresses and date of birth', () => {
    render(<PersonalDetailsCard details={FULL} />);

    expect(value('Employee ID')).toHaveTextContent('EMP03');
    expect(value('Contact number')).toHaveTextContent('0300-1234567');
    expect(value('Current address')).toHaveTextContent('House 12, Street 4, G-9/2, Islamabad');
    expect(value('Permanent address')).toHaveTextContent('House 7, Mall Road, Lahore');
    expect(value('Date of birth')).toHaveTextContent('23 Apr 1995');
  });

  it('hides the middle of the CNIC until asked, then hides it again', async () => {
    render(<PersonalDetailsCard details={FULL} />);
    expect(value('CNIC')).toHaveTextContent('35202-•••••••-1');

    await userEvent.click(screen.getByRole('button', { name: 'Show CNIC' }));
    expect(value('CNIC')).toHaveTextContent('35202-1234567-1');

    await userEvent.click(screen.getByRole('button', { name: 'Hide CNIC' }));
    expect(value('CNIC')).toHaveTextContent('35202-•••••••-1');
  });

  it('says what is missing instead of leaving gaps', () => {
    render(
      <PersonalDetailsCard
        details={{ ...FULL, cnic: null, dateOfBirth: null, permanentAddress: null }}
      />,
    );

    expect(value('CNIC')).toHaveTextContent('Not added yet');
    expect(value('Date of birth')).toHaveTextContent('Not added yet');
    expect(screen.queryByRole('button', { name: 'Show CNIC' })).not.toBeInTheDocument();
  });

  it('has nothing to type into: it is for reading', () => {
    render(<PersonalDetailsCard details={FULL} note="To correct anything, ask your Admin." />);

    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(screen.getByText('To correct anything, ask your Admin.')).toBeInTheDocument();
  });

  it('masks a CNIC by its middle seven digits', () => {
    expect(maskCnic('42101-9876543-2')).toBe('42101-•••••••-2');
  });
});
