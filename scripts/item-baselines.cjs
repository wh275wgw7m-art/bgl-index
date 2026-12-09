const LEGACY_REFERENCE = 6;
const MAX_OBSERVATION_AGE = 2 * 60 * 60 * 1000;

function latestBaselineObservation(market, now = Date.now()) {
  const observations = market?.observations;
  if (!Array.isArray(observations)) return null;
  return observations.reduce((latest, observation) => {
    const at = Date.parse(observation?.date);
    if (observation?.kind !== 'bpi' || !Number.isFinite(observation.price) ||
        observation.price <= 0 || !Number.isFinite(at) || at > now ||
        now - at > MAX_OBSERVATION_AGE) return latest;
    return !latest || at >= Date.parse(latest.date) ? observation : latest;
  }, null);
}

function updateBaseline(old, incoming, observation, now = Date.now()) {
  const price = Number(incoming.base);
  if (!Number.isFinite(price) || price <= 0) throw Error('Invalid manual price');
  if (old && Number(old.base) === price) return { ...old };
  if (!latestBaselineObservation({ observations: [observation] }, now)) {
    throw Error('Missing or stale reference observation');
  }
  const effectiveAt = new Date(now).toISOString();
  const history = [...(old?.baselineHistory ?? [])];
  if (old) {
    history.push({
      base: Number(old.base),
      referenceBpi: old.referenceBpi ?? LEGACY_REFERENCE,
      sensitivity: old.sensitivity ?? 1,
      from: old.baselineUpdatedAt ?? null,
      until: effectiveAt
    });
  }
  return {
    ...old, ...incoming, base: price,
    referenceBpi: observation.price,
    baselineUpdatedAt: effectiveAt,
    baselineObservationAt: observation.date,
    baselineHistory: history,
    ...(!old && { baselineCreatedAt: observation.date })
  };
}

module.exports = { LEGACY_REFERENCE, latestBaselineObservation, updateBaseline };
