// The claim's answer: a vault item bundle (docs/SNACKS.md), the same one the
// VettID app takes from vettid://add-items. The page's Copy flow reads it.

/** Between a key's name and the machine's address in its item name. */
export const NAME_SEP = ' · ';

/**
 * One row per item with a secret field: the label is the name's part before
 * " · " ("GPU key"), the name the whole item name, the value the secret.
 */
export function keyRows(bundle) {
  const items = bundle && Array.isArray(bundle.items) ? bundle.items : [];
  return items.flatMap((item) => {
    const name = typeof item.name === 'string' ? item.name : '';
    const field = Array.isArray(item.fields) ? item.fields.find((f) => f && f.secret && typeof f.value === 'string') : undefined;
    if (!name || !field) return [];
    const cut = name.indexOf(NAME_SEP);
    return [{ label: cut > 0 ? name.slice(0, cut) : name, name, value: field.value }];
  });
}

/** The VettID app's link for this claim: the same fragment as the claim page's own URL, nothing else. */
export const addItemsHref = (claimId, k) => `vettid://add-items#${claimId}.${k}`;
