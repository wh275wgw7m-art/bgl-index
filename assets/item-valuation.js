(() => {
  function itemValue(item, bpi) {
    return Math.max(0, Number(item.base) *
      (1 + Number(item.sensitivity ?? 1) * (Number(item.referenceBpi ?? 6) / bpi - 1)));
  }

  function historicalItemValue(item, observation) {
    const at = Date.parse(observation.date);
    if (!Number.isFinite(at) || at < Date.parse(item.baselineCreatedAt)) return NaN;
    const revision = (item.baselineHistory ?? []).find(entry =>
      (!entry.from || at >= Date.parse(entry.from)) && at < Date.parse(entry.until));
    return itemValue(revision ?? item, observation.price);
  }

  const valuation = { itemValue, historicalItemValue };
  if (typeof module === 'undefined') window.neptuneValuation = valuation;
  else module.exports = valuation;
})();
