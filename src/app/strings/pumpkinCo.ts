/**
 * Narrative copy for the fictional Pumpkin and Co. example scenario.
 * Part of the keyed string catalogue merged by src/app/strings.ts. Keys are dotted, values are full English sentences.
 * Why: the UI never hard-codes text. These lines describe the setup only; every number the user sees
 * (profit, backlog, breach probability) must come from the engine at run time, so none appear here.
 */
export const PUMPKIN_CO_STRINGS = {
  'example.pumpkin.title': 'Pumpkin & Co. Halloween flash sale',
  'example.pumpkin.summary':
    'A small online shop runs a 14-day Halloween window with a 3-day flash sale. In this model, more advertising brings more orders, but a limited stock and a fixed warehouse picking capacity can turn extra demand into delays and lost sales.',
  'example.pumpkin.decision':
    'With a limited budget, which small set of moves gives the highest 14-day cumulative profit in this model, and does any obvious move make it worse?',
  'example.pumpkin.fictionNotice':
    'Pumpkin & Co. is an invented shop. Every number in this model is an illustrative assumption that is not calibrated to real data. Results are conditional on those assumptions and say nothing about any real business. The profit shown is an operating profit inside the model: it counts advertising spend and picker wages, but not the one-off fees of the temporary pickers, the expedited restock or the larger restock order. Those fees are charged separately, as the cost of an intervention against the budget, and are not subtracted from the profit figure.',
  'example.pumpkin.selection.doubled_ads_14d':
    'Double advertising for all 14 days, with no extra warehouse capacity.',
  'example.pumpkin.selection.peak_ads_and_temps':
    'Double advertising for days 4 to 7 and hire two temporary pickers for days 5 to 9.',
  'example.pumpkin.selection.peak_ads_alone':
    'Double advertising for days 4 to 7 only.',
  'example.pumpkin.selection.temps_alone':
    'Hire two temporary pickers for days 5 to 9 only.',
  'example.pumpkin.selection.discount_alone':
    'Offer a 20% flash discount on days 5 to 7 only. In this model the discount lifts orders on the day they are accepted, but each order is priced on the day it ships, so orders shipped after the sale pay full price.',
} as const
