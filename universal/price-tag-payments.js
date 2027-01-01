/* Read-only showroom previews using the same quote service as Build & Buy. */
(function(root){
 'use strict';

 const origin = 'https://westendpower-configurator-api.westendpower-nm.workers.dev';
 const clean = value => String(value ?? '').trim();
 const isAmount = value => typeof value === 'number' && Number.isFinite(value) && value >= 0;
 const skuKey = value => clean(value).replace(/[^a-z0-9]/gi, '').toUpperCase();
 const pickup = 'NEW_MILFORD';

 async function request(path, body, signal) {
  const response = await fetch(origin + path, {
   method: 'POST',
   headers: {'Content-Type': 'application/json'},
   body: JSON.stringify(body),
   signal
  });
  const result = await response.json().catch(() => null);
  if (!response.ok || result?.ok !== true) {
   const error = Error(result?.error || 'Payment pricing could not be confirmed.');
   error.status = response.status;
   throw error;
  }
  return result;
 }

 async function source(product, params) {
  const sku = clean(product.SKU), brandId = clean(product.BrandID || params.get('brand')).toUpperCase();
  const unit = params.get('unit');
  const exact = params.get('inventoryId');
  // Marketplace cards pass an empty inventory ID when no unit has been chosen.
  if (!unit && !exact && params.get('stockChoice') === 'orderable') return {orderable: true};
  const choices = await root.WestEndPayments.inventory(brandId, sku);
  if (!unit && !exact) return choices.length ? {choices} : {};
  const match = choices.find(row => unit ? clean(row.unitRef) === unit : clean(row.selectionId) === exact);
  if (!match) throw Error('The selected unit is no longer available. Check stock in Build & Buy.');
  return {stock: match};
 }

 function confirmed(quote, method, item) {
  const line = quote?.lines?.[0];
  return quote?.ok === true && quote.paymentMethod === method && quote.fulfillment === pickup &&
   isAmount(quote.total) && Array.isArray(quote.issues) && !quote.issues.length &&
   !quote.excludedFactoryFreight?.length && quote.lines?.length === 1 &&
   skuKey(line?.sku) === skuKey(item.sku) && clean(line?.brandId).toUpperCase() === item.brandId &&
   Number(line?.quantity) === 1 && isAmount(line?.unitPrice) &&
   // Public orderable quotes can include automatic payment discounts.
   !(item.inventoryId && Number(line.discount) > 0) &&
   // Public quote lines redact inventory IDs but confirm the requested pricing source.
   (!clean(line?.inventoryId) || clean(line.inventoryId) === item.inventoryId) &&
   line?.pricingSource === (item.inventoryId ? 'stock' : 'orderable') &&
   (!item.inventoryId || quote.stockPricingVersion === 1);
 }

 function orderPrograms(programs) {
  const valid = (programs || []).filter(p => clean(p.ProgramID) && clean(p.APR) &&
   Number.isFinite(Number(p.APR)) && Number(p.APR) >= 0 && Number.isInteger(Number(p.TermMonths)) && Number(p.TermMonths) > 0);
  return valid.sort((a, b) => Number(a.APR) - Number(b.APR) || Number(b.TermMonths) - Number(a.TermMonths));
 }

 async function load(product, params, signal, selection) {
  const sku = clean(product.SKU), brandId = clean(product.BrandID || params.get('brand')).toUpperCase();
  const {stock, orderable, implement} = selection;
  const inventoryId = clean(stock?.selectionId);
  if (stock) return {inventoryId, unitRef: clean(stock.unitRef), store: clean(stock.store), dealerSpecial: stock.dealerSpecial !== false};
  const item = {brandId, sku, inventoryId, quantity: 1, type: implement ? 'attachment' : 'tool', setupSelected: clean(product.AssemblyOption).toUpperCase() === 'F'};
  const body = (paymentMethod, financeProgramIds = {}) => ({items: [item], paymentMethod, fulfillment: pickup, zip: '', financeProgramIds});
  const cashCredit = async () => {
   const methods = ['cash', 'credit'];
   const result = await request('/marketplace-quote', {quoteBatchVersion: 1, requests: methods.map(method => body(method))}, signal);
   return Object.fromEntries(methods.map((method, i) => {
    const quote = result.quotes?.[i]?.quote;
    return [method, confirmed(quote, method, item) ? quote : null];
   }));
  };
  const financing = async () => {
   const data = await request('/customer-finance-programs', {brandId, sku, inventoryId, quantity: 1,
    ...(inventoryId ? {inventorySelectionRequired: true} : {})}, signal);
   if (implement) {
    const program = root.WestEndPayments.bestMarketplaceFinanceProgram(data.programs);
    if (!program) return null;
    const estimate = await root.WestEndPayments.quote(brandId, sku, product, 'finance', program, '');
    return {quote: {total: estimate.outTheDoor}, freightPending: !estimate.freightConfirmed,
     plan: {program, monthlyPayment: estimate.monthly, requiredDown: estimate.requiredDown, applicationFee: estimate.applicationFee}};
   }
   let unconfirmed = false;
   for (const program of orderPrograms(data.programs)) {
    try {
     const quote = await request('/marketplace-quote', body('finance', {[brandId]: clean(program.ProgramID)}), signal);
     if (!confirmed(quote, 'finance', item)) {
      unconfirmed = true;
      continue;
     }
     const plan = quote.financePlans?.find(plan => clean(plan.brandId).toUpperCase() === brandId &&
      clean(plan.program?.ProgramID) === clean(program.ProgramID));
     if (plan && isAmount(plan.monthlyPayment) && isAmount(plan.requiredDown) && isAmount(plan.applicationFee)) return {quote, plan};
     unconfirmed = true;
    } catch (error) {
     if (error.status !== 400 || !/not eligible|financed amount.*limits|requires full payment upfront/i.test(error.message)) throw error;
    }
   }
   if (unconfirmed) throw Error('Financing could not be confirmed.');
   return null;
  };
  const [totals, finance] = await Promise.allSettled([cashCredit(), financing()]);
  return {
   cash: totals.value?.cash || null, credit: totals.value?.credit || null, finance: finance.value || null,
   inventoryId, unitRef: clean(stock?.unitRef), store: clean(stock?.store), orderable,
   financeUnavailable: finance.status === 'fulfilled' && finance.value === null
  };
 }

 root.WEPShowroomPayments = {source, load};
})(window);
