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
            <h2 className="text-sm font-semibold text-[#171717] dark:text-[#F4F4F5]">
              VPS Expense Summary
            </h2>
            <span className="inline-flex items-center gap-1 font-mono text-[11px] text-[#71717A] dark:text-[#A1A1AA]">
              <Lock className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>Admin only</span>
            </span>
          </div>
          <span className="font-mono text-xs tabular-nums text-[#71717A] dark:text-[#A1A1AA]">
            {breakdownNote}
            {currencyLabels ? ` · ${currencyLabels}` : ''}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {/* Card 1: Total Monthly Cost */}
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="rounded-xl border border-[#E8E6E1] dark:border-[#27272A] bg-[#FFFFFF] dark:bg-[#151518] p-5 transition-colors hover:border-[#D4D2CC] dark:hover:border-[#3F3F46]"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-[#71717A] dark:text-[#A1A1AA]">
                Total Monthly Cost
              </span>
              <Wallet
                className="h-4 w-4 shrink-0 text-[#71717A] dark:text-[#A1A1AA]"
                aria-hidden="true"
              />
            </div>

            <div className="mt-2 flex items-baseline gap-1.5">
              <span className="font-mono text-2xl font-semibold tracking-tight text-[#171717] dark:text-[#F4F4F5] tabular-nums">
                {formatCurrencyValue(summary.monthlyTotal, 'USD')}
              </span>
              <span className="text-xs font-medium text-[#71717A] dark:text-[#A1A1AA]">
                / month
              </span>
              {summary.hasCurrencyConversion && (
                <span className="font-mono text-[11px] text-[#A1A1AA] dark:text-[#71717A]">
                  · est. USD
                </span>
              )}
            </div>

            {showCurrencyBreakdown && (
              <div
                className="mt-1.5 flex flex-wrap items-baseline gap-x-2 gap-y-1 font-mono text-xs font-medium text-[#52525B] dark:text-[#D4D4D8] tabular-nums"
                data-testid="monthly-currency-breakdown"
              >
                {currencies.map((entry, idx) => (
                  <React.Fragment key={entry.currency}>
                    {idx > 0 && (
                      <span
                        className="text-[#A1A1AA] dark:text-[#52525B]"
                        aria-hidden="true"
                      >
                        +
                      </span>
                    )}
                    <span>
                      {formatCurrencyValue(entry.monthlyTotal, entry.currency)}{' '}
                      <span className="text-[11px] font-normal text-[#71717A] dark:text-[#A1A1AA]">
                        {entry.currency}
                      </span>
                    </span>
                  </React.Fragment>
                ))}
              </div>
            )}

            <p className="mt-1.5 text-xs text-[#71717A] dark:text-[#A1A1AA]">
              {summary.hasCurrencyConversion
                ? 'Unified USD total converted from native billing currencies'
                : 'Normalized monthly recurring cost across all Komari nodes'}
              {oneTimeNotes.length > 0 ? ` · Excl. ${oneTimeNotes.join(' + ')} one-time` : ''}
            </p>
          </motion.div>

          {/* Card 2: Total Yearly Cost */}
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2, delay: 0.04, ease: [0.16, 1, 0.3, 1] }}
            className="rounded-xl border border-[#E8E6E1] dark:border-[#27272A] bg-[#FFFFFF] dark:bg-[#151518] p-5 transition-colors hover:border-[#D4D2CC] dark:hover:border-[#3F3F46]"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-[#71717A] dark:text-[#A1A1AA]">
                Total Yearly Cost
              </span>
              <CalendarDays
                className="h-4 w-4 shrink-0 text-[#71717A] dark:text-[#A1A1AA]"
                aria-hidden="true"
              />
            </div>

            <div className="mt-2 flex items-baseline gap-1.5">
              <span className="font-mono text-2xl font-semibold tracking-tight text-[#171717] dark:text-[#F4F4F5] tabular-nums">
                {formatCurrencyValue(summary.yearlyTotal, 'USD')}
              </span>
              <span className="text-xs font-medium text-[#71717A] dark:text-[#A1A1AA]">
                / year
              </span>
              {summary.hasCurrencyConversion && (
                <span className="font-mono text-[11px] text-[#A1A1AA] dark:text-[#71717A]">
                  · est. USD
                </span>
              )}
            </div>

            {showCurrencyBreakdown && (
              <div
                className="mt-1.5 flex flex-wrap items-baseline gap-x-2 gap-y-1 font-mono text-xs font-medium text-[#52525B] dark:text-[#D4D4D8] tabular-nums"
                data-testid="yearly-currency-breakdown"
              >
                {currencies.map((entry, idx) => (
                  <React.Fragment key={entry.currency}>
                    {idx > 0 && (
                      <span
                        className="text-[#A1A1AA] dark:text-[#52525B]"
                        aria-hidden="true"
                      >
                        +
                      </span>
                    )}
                    <span>
                      {formatCurrencyValue(entry.yearlyTotal, entry.currency)}{' '}
                      <span className="text-[11px] font-normal text-[#71717A] dark:text-[#A1A1AA]">
                        {entry.currency}
                      </span>
                    </span>
                  </React.Fragment>
                ))}
              </div>
            )}

            <p className="mt-1.5 text-xs text-[#71717A] dark:text-[#A1A1AA]">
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
