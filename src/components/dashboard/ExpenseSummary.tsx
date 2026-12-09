import React from 'react';
import { CalendarDays, Lock, Wallet } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import type { FleetExpenseSummary } from '../../types/komari';
import { formatCurrencyValue } from '../../utils/telemetry';

interface ExpenseSummaryProps {
  isAdmin: boolean;
  visible: boolean;
  summary: FleetExpenseSummary;
}

/**
 * Displays two aggregate VPS expense cards (Total Monthly Cost and Total Yearly Cost)
 * derived directly from original Komari node price, currency, and billing_cycle metadata.
 * Groups totals accurately per currency so USD, EUR, etc. are never blindly mixed 1:1.
 * Strictly restricted to authenticated Komari administrators; hidden from guests.
 */
export const ExpenseSummary: React.FC<ExpenseSummaryProps> = React.memo(
  ({ isAdmin, visible, summary }) => {
    const prefersReducedMotion = useReducedMotion();

    if (!isAdmin || !visible || summary.pricedNodesCount === 0) {
      return null;
    }

    const currencies = summary.byCurrency;
    const showCurrencyBreakdown =
      currencies.length > 1 || summary.hasCurrencyConversion;
    const currencyLabels = currencies
      .map((c) => `${c.nodeCount} ${c.currency}`)
      .join(' · ');

    const breakdownNote =
      summary.freeNodesCount > 0
        ? `${summary.pricedNodesCount} paid · ${summary.freeNodesCount} free`
        : `${summary.pricedNodesCount} paid VPS nodes`;

    const oneTimeNotes = currencies
      .filter((c) => c.oneTimeTotal > 0)
      .map((c) => formatCurrencyValue(c.oneTimeTotal, c.currency));

    return (
      <section aria-label="VPS Expense Summary" data-testid="vps-expense-summary">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
              VPS Expense Summary
            </h2>
            <span className="inline-flex items-center gap-1 font-mono text-[11px] text-[#64748B] dark:text-[#94A3B8]">
              <Lock className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>Admin only</span>
            </span>
          </div>
          <span className="font-mono text-xs tabular-nums text-[#64748B] dark:text-[#94A3B8]">
            {breakdownNote}
            {currencyLabels ? ` · ${currencyLabels}` : ''}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {/* Card 1: Total Monthly Cost */}
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            whileHover={prefersReducedMotion ? undefined : { y: -2 }}
            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
            className="rounded-xl border border-[#E2E8F0] dark:border-[#263247] bg-[#FFFFFF] dark:bg-[#151E2D] p-5 transition-colors hover:border-[#CBD5E1] dark:hover:border-[#334460]"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-[#64748B] dark:text-[#94A3B8]">
                Total Monthly Cost
              </span>
              <Wallet
                className="h-4 w-4 shrink-0 text-[#4F46E5] dark:text-[#6366F1]"
                aria-hidden="true"
              />
            </div>

            <div className="mt-2.5 flex items-baseline gap-1.5">
              <span className="font-mono text-2xl font-semibold tracking-tight text-[#0F172A] dark:text-[#F1F5F9] tabular-nums">
                {formatCurrencyValue(summary.monthlyTotal, 'USD')}
              </span>
              <span className="text-xs font-medium text-[#64748B] dark:text-[#94A3B8]">
                / month
              </span>
              {summary.hasCurrencyConversion && (
                <span className="font-mono text-[11px] text-[#94A3B8] dark:text-[#64748B]">
                  · est. USD
                </span>
              )}
            </div>

            {showCurrencyBreakdown && (
              <div
                className="mt-2 flex flex-wrap items-baseline gap-x-2 gap-y-1 font-mono text-xs font-medium text-[#334155] dark:text-[#CBD5E1] tabular-nums"
                data-testid="monthly-currency-breakdown"
              >
                {currencies.map((entry, idx) => (
                  <React.Fragment key={entry.currency}>
                    {idx > 0 && (
                      <span
                        className="text-[#94A3B8] dark:text-[#475569]"
                        aria-hidden="true"
                      >
                        +
                      </span>
                    )}
                    <span>
                      {formatCurrencyValue(entry.monthlyTotal, entry.currency)}{' '}
                      <span className="text-[11px] font-normal text-[#64748B] dark:text-[#94A3B8]">
                        {entry.currency}
                      </span>
                    </span>
                  </React.Fragment>
                ))}
              </div>
            )}

            <p className="mt-1.5 text-xs text-[#64748B] dark:text-[#94A3B8]">
              {summary.hasCurrencyConversion
                ? 'Unified USD total converted from native billing currencies'
                : 'Normalized monthly recurring cost across all Komari nodes'}
              {oneTimeNotes.length > 0 ? ` · Excl. ${oneTimeNotes.join(' + ')} one-time` : ''}
            </p>
          </motion.div>

          {/* Card 2: Total Yearly Cost */}
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            whileHover={prefersReducedMotion ? undefined : { y: -2 }}
            transition={{ duration: 0.24, delay: 0.05, ease: [0.16, 1, 0.3, 1] }}
            className="rounded-xl border border-[#E2E8F0] dark:border-[#263247] bg-[#FFFFFF] dark:bg-[#151E2D] p-5 transition-colors hover:border-[#CBD5E1] dark:hover:border-[#334460]"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-[#64748B] dark:text-[#94A3B8]">
                Total Yearly Cost
              </span>
              <CalendarDays
                className="h-4 w-4 shrink-0 text-[#4F46E5] dark:text-[#6366F1]"
                aria-hidden="true"
              />
            </div>

            <div className="mt-2.5 flex items-baseline gap-1.5">
              <span className="font-mono text-2xl font-semibold tracking-tight text-[#0F172A] dark:text-[#F1F5F9] tabular-nums">
                {formatCurrencyValue(summary.yearlyTotal, 'USD')}
              </span>
              <span className="text-xs font-medium text-[#64748B] dark:text-[#94A3B8]">
                / year
              </span>
              {summary.hasCurrencyConversion && (
                <span className="font-mono text-[11px] text-[#94A3B8] dark:text-[#64748B]">
                  · est. USD
                </span>
              )}
            </div>

            {showCurrencyBreakdown && (
              <div
                className="mt-2 flex flex-wrap items-baseline gap-x-2 gap-y-1 font-mono text-xs font-medium text-[#334155] dark:text-[#CBD5E1] tabular-nums"
                data-testid="yearly-currency-breakdown"
              >
                {currencies.map((entry, idx) => (
                  <React.Fragment key={entry.currency}>
                    {idx > 0 && (
                      <span
                        className="text-[#94A3B8] dark:text-[#475569]"
                        aria-hidden="true"
                      >
                        +
                      </span>
                    )}
                    <span>
                      {formatCurrencyValue(entry.yearlyTotal, entry.currency)}{' '}
                      <span className="text-[11px] font-normal text-[#64748B] dark:text-[#94A3B8]">
                        {entry.currency}
                      </span>
                    </span>
                  </React.Fragment>
                ))}
              </div>
            )}

            <p className="mt-1.5 text-xs text-[#64748B] dark:text-[#94A3B8]">
              {summary.hasCurrencyConversion
                ? 'Annualized USD total converted from native billing currencies'
                : 'Annualized recurring cost across all Komari nodes'}
            </p>
          </motion.div>
        </div>
      </section>
    );
  }
);
ExpenseSummary.displayName = 'ExpenseSummary';
