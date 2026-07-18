import countryRegionData from 'country-region-data/data.json';

// Every recognized country + its first-level administrative divisions (states,
// provinces, territories), bundled locally so location entry never depends on a
// third-party geocoding API being up. Every one of the 249 countries in this
// dataset has at least one region, so the state/province dropdown always has
// something to show once a country is picked — no free-text fallback needed.
const COUNTRIES = [...countryRegionData].sort((a, b) => a.countryName.localeCompare(b.countryName));

export default function LocationFields({
  country,
  state,
  city,
  onCountryChange,
  onStateChange,
  onCityChange,
  required = false,
}) {
  const selectedCountry = COUNTRIES.find((c) => c.countryName === country);
  const regions = selectedCountry
    ? [...selectedCountry.regions].sort((a, b) => a.name.localeCompare(b.name))
    : [];

  return (
    <>
      <div className="field">
        <label>Country</label>
        <select
          value={country}
          required={required}
          onChange={(e) => {
            onCountryChange(e.target.value);
            onStateChange('');
          }}
        >
          <option value="">Select a country…</option>
          {COUNTRIES.map((c) => (
            <option key={c.countryShortCode} value={c.countryName}>
              {c.countryName}
            </option>
          ))}
        </select>
      </div>
      <div className="field">
        <label>State / Province</label>
        <select
          value={state}
          required={required}
          disabled={!selectedCountry}
          onChange={(e) => onStateChange(e.target.value)}
        >
          <option value="">
            {selectedCountry ? 'Select a state/province…' : 'Select a country first'}
          </option>
          {regions.map((r) => (
            <option key={r.shortCode || r.name} value={r.name}>
              {r.name}
            </option>
          ))}
        </select>
      </div>
      <div className="field">
        <label>City</label>
        <input value={city} onChange={(e) => onCityChange(e.target.value)} required={required} />
      </div>
    </>
  );
}
