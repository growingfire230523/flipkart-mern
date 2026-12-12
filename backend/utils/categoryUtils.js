// Helpers for product category / sub-category values and filters.

// Turn a value that may be an array, a JSON string of an array, or a plain string
// into a clean array of unique strings.
const toStringList = (value) => {
    let raw = value;
    if (typeof raw === 'string') {
        const s = raw.trim();
        if (!s) return [];
        if (s.startsWith('[')) {
            try {
                raw = JSON.parse(s);
            } catch {
                raw = [s];
            }
        } else {
            raw = [s];
        }
    }
    if (!Array.isArray(raw)) return [];
    const out = [];
    for (const item of raw) {
        const v = String(item ?? '').trim();
        if (!v) continue;
        // A nested JSON string such as '["SKIN CARE"]' -> 'SKIN CARE'
        if (v.startsWith('[')) {
            try {
                const parsed = JSON.parse(v);
                if (Array.isArray(parsed)) {
                    parsed.forEach((p) => {
                        const pv = String(p ?? '').trim();
                        if (pv && !out.includes(pv)) out.push(pv);
                    });
                    continue;
                }
            } catch {
                // Keep the raw value.
            }
        }
        if (!out.includes(v)) out.push(v);
    }
    return out;
};

// Match a product by its primary category OR by any value in its category list.
// The result uses $and so it can be combined with an existing $or (keyword search).
const applyCategoryMatch = (query = {}) => {
    const { category, subCategory, ...rest } = query;
    const cat = String(category ?? '').trim();
    const sub = String(subCategory ?? '').trim();

    const clauses = [];
    if (cat) clauses.push({ $or: [{ category: cat }, { categories: cat }] });
    if (sub) clauses.push({ $or: [{ subCategory: sub }, { subCategories: sub }] });
    if (!clauses.length) return rest;

    return { ...rest, $and: [...(Array.isArray(rest.$and) ? rest.$and : []), ...clauses] };
};

module.exports = {
    toStringList,
    applyCategoryMatch,
};
