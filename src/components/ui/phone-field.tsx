"use client";

import { useMemo, useState } from "react";
import { Input } from "@/components/ui/field";
import { SearchableSelect } from "@/components/ui/searchable-select";
import { DEFAULT_DIAL_COUNTRY, dialCountries, toE164 } from "@/lib/dial-codes";

/** Other names people type for a country. */
const ALSO_CALLED: Record<string, string[]> = {
  GB: ["UK", "Britain", "England", "Scotland", "Wales"],
  US: ["USA", "America"],
  TR: ["Turkey"],
  AE: ["UAE", "Dubai"],
  CD: ["DRC"],
  ZA: ["RSA"],
};

type Props = {
  /** The id of the number field: the `<label htmlFor>` of its `Field` points at it. */
  id: string;
  /** The form field name. The value sent is the whole number, "+263772123456". */
  name: string;
  required?: boolean;
  /** ISO code of the country picked to start with. */
  defaultCountry?: string;
  "aria-invalid"?: boolean;
  "aria-describedby"?: string;
};

/**
 * A phone number with a country picker in front: the flag, the dialing code
 * and the country's name, searchable by any of them. The person picks their
 * country and types the number as they would dial it at home; the form gets
 * one field, `name`, holding the number in international form. Someone who
 * types the number with its own "+" is taken at their word.
 */
export function PhoneField({ id, name, required, defaultCountry = DEFAULT_DIAL_COUNTRY, "aria-invalid": invalid, "aria-describedby": describedBy }: Props) {
  const [country, setCountry] = useState(defaultCountry);
  const [number, setNumber] = useState("");
  const options = useMemo(
    () =>
      dialCountries().map(({ iso, dial, name: countryName, flag }) => ({
        value: iso,
        label: `${flag} +${dial}`,
        secondary: countryName,
        keywords: [iso, dial, ...(ALSO_CALLED[iso] ?? [])],
      })),
    [],
  );

  return (
    <div className="grid grid-cols-[9.5rem_minmax(0,1fr)] gap-2">
      <SearchableSelect
        id={`${id}-country`}
        aria-label="Country dialing code"
        // The field only has room for the flag and the code; the list also names the country.
        listClassName="left-0 w-72 max-w-[calc(100vw-2rem)]"
        value={country}
        onValueChange={setCountry}
        options={options}
      />
      <Input
        id={id}
        type="tel"
        inputMode="tel"
        required={required}
        autoComplete="tel-national"
        value={number}
        onChange={(event) => setNumber(event.target.value)}
        aria-invalid={invalid}
        aria-describedby={describedBy}
      />
      <input type="hidden" name={name} value={toE164(country, number)} />
    </div>
  );
}
