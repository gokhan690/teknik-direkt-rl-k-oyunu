import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import { wageBill } from '../finance/finance';
import { newGame } from '../testkit';
import { loanShareFor } from './market';

const MIN = BALANCE.transfer.loanMinShare;

function setup() {
  const g = newGame('kiralik-pay', 0);
  const ai = g.clubs.filter((c) => c.id !== g.user.clubId);
  return { g, lender: ai[0]!, borrower: ai[1]! };
}

describe('kiralamada ücret payı bütçeye göre ayarlanır', () => {
  it('oda istenen payı karşılıyorsa pay aynen kalır', () => {
    const { g, lender, borrower } = setup();
    borrower.fin.wageBudget = wageBill(g, borrower) + 10_000;
    expect(loanShareFor(g, lender, borrower, 10_000, 100)).toBe(100);
    expect(loanShareFor(g, lender, borrower, 10_000, 60)).toBe(60);
  });

  it('oda yetmiyorsa borçlanan kulübün payı sığan en yüksek 5 katına, en çok istenen paya iner; en az loanMinShare', () => {
    const { g, lender, borrower } = setup();
    lender.fin.stress = 0;
    lender.fin.wageBudget = wageBill(g, lender) * 2;
    borrower.fin.wageBudget = wageBill(g, borrower) + 7_300;
    const share = loanShareFor(g, lender, borrower, 10_000, 100);
    expect(share).toBe(70);
    expect(share % 5).toBe(0);
    expect(wageBill(g, borrower) + Math.round((10_000 * share) / 100)).toBeLessThanOrEqual(borrower.fin.wageBudget);
    borrower.fin.wageBudget = wageBill(g, borrower) + (10_000 * MIN) / 100;
    expect(loanShareFor(g, lender, borrower, 10_000, 100)).toBe(MIN);
  });

  it('oda en düşük paya bile yetmiyorsa kiralama olmaz', () => {
    const { g, lender, borrower } = setup();
    lender.fin.wageBudget = wageBill(g, lender) * 2;
    borrower.fin.wageBudget = wageBill(g, borrower) + (10_000 * MIN) / 100 - 1000;
    expect(loanShareFor(g, lender, borrower, 10_000, 100)).toBe(0);
  });

  it('maaş yükünü bütçesinin üstüne taşıyan ya da mali baskıdaki kiralayan payı düşürmez', () => {
    const { g, lender, borrower } = setup();
    borrower.fin.wageBudget = wageBill(g, borrower) + 7_300;
    lender.fin.wageBudget = wageBill(g, lender) * 2;
    lender.fin.stress = 1;
    expect(loanShareFor(g, lender, borrower, 10_000, 100)).toBe(0);
    lender.fin.stress = 0;
    lender.fin.wageBudget = wageBill(g, lender) - 1;
    expect(loanShareFor(g, lender, borrower, 10_000, 100)).toBe(0);
    // Pay zaten sığıyorsa kiralayanın durumu fark etmez.
    expect(loanShareFor(g, lender, borrower, 10_000, 70)).toBe(70);
  });

  it('kullanıcının kulübü kiralayan olsa da aynı sonuç (kullanıcı ayrımı yok)', () => {
    const { g, lender, borrower } = setup();
    borrower.fin.wageBudget = wageBill(g, borrower) + 7_300;
    lender.fin.wageBudget = wageBill(g, lender) * 2;
    const before = loanShareFor(g, lender, borrower, 10_000, 100);
    g.user.clubId = lender.id;
    expect(loanShareFor(g, lender, borrower, 10_000, 100)).toBe(before);
  });
});
