export const SEARCH_ENDPOINT =
  "https://affiliate-api.flipkart.net/affiliate/1.0/search.json";
const safeURL = (value, hosts) => {
  try {
    const u = new URL(value);
    if (
      !["http:", "https:"].includes(u.protocol) ||
      u.username ||
      u.password ||
      !hosts.some((h) => u.hostname === h || u.hostname.endsWith("." + h))
    )
      return null;
    u.protocol = "https:";
    return u.toString();
  } catch {
    return null;
  }
};
const amount = (value) =>
  value &&
  value.currency === "INR" &&
  typeof value.amount === "number" &&
  Number.isFinite(value.amount) &&
  value.amount >= 0
    ? value.amount
    : null;
export function normalize(record) {
  const p = record?.productBaseInfoV1;
  if (!p || typeof p.productId !== "string" || typeof p.title !== "string")
    return null;
  const mrp = amount(p.maximumRetailPrice);
  const price =
    amount(p.flipkartSpecialPrice) ?? amount(p.flipkartSellingPrice);
  const productUrl = safeURL(p.productUrl, ["flipkart.com"]);
  const discount =
    mrp > 0 && price !== null && price < mrp
      ? Math.round(((mrp - price) / mrp) * 100)
      : null;
  const images = ["800x800", "400x400", "200x200", "unknown"]
    .map((k) =>
      safeURL(p.imageUrls?.[k], ["fkcdn.com", "flixcart.com", "flipkart.com"]),
    )
    .filter(Boolean);
  return {
    id: p.productId,
    title: p.title,
    brand: typeof p.productBrand === "string" ? p.productBrand : "",
    image: images[0] ?? null,
    price,
    mrp,
    discount,
    inStock: typeof p.inStock === "boolean" ? p.inStock : null,
    productUrl,
    tracked: !!productUrl && !!new URL(productUrl).searchParams.get("affid"),
    shipping: amount(record.productShippingInfoV1?.shippingCharges),
  };
}
export class APIError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
export async function searchFlipkart({
  query,
  count = 10,
  id,
  token,
  fetchImpl = fetch,
}) {
  if (!id || !token)
    throw new APIError(
      503,
      "Configure the Flipkart Affiliate Tracking ID and API token on the server.",
    );
  query = String(query ?? "").trim();
  if (!query || query.length > 120)
    throw new APIError(
      400,
      "Enter a search term between 1 and 120 characters.",
    );
  if (!Number.isInteger(count) || count < 1 || count > 10)
    throw new APIError(400, "Choose between 1 and 10 results.");
  const url = new URL(SEARCH_ENDPOINT);
  url.searchParams.set("query", query);
  url.searchParams.set("resultCount", String(count));
  let response;
  try {
    response = await fetchImpl(url, {
      headers: {
        "Fk-Affiliate-Id": id,
        "Fk-Affiliate-Token": token,
        Accept: "application/json",
      },
      signal: AbortSignal.timeout(15000),
      redirect: "error",
    });
  } catch {
    throw new APIError(
      502,
      "Could not reach the Flipkart affiliate API. Try again later.",
    );
  }
  if (!response.ok) {
    if (response.status === 401 || response.status === 403)
      throw new APIError(
        403,
        "Flipkart rejected the credentials or API permissions. Check the tracking ID and token.",
      );
    if (response.status === 429)
      throw new APIError(
        429,
        "Flipkart rate limit reached. Please wait and try again.",
      );
    throw new APIError(502, "Flipkart returned HTTP " + response.status + ".");
  }
  let data;
  try {
    data = await response.json();
  } catch {
    throw new APIError(502, "Flipkart returned an invalid JSON response.");
  }
  // Live Flipkart responses may use products; the published example uses productInfoList.
  const rows = Array.isArray(data?.products)
    ? data.products
    : data?.productInfoList;
  if (!Array.isArray(rows))
    throw new APIError(
      502,
      "Flipkart did not return a recognized product list.",
    );
  const normalized = rows.map(normalize).filter(Boolean);
  if (rows.length && !normalized.length)
    throw new APIError(
      502,
      "Flipkart returned products, but none matched the expected product schema.",
    );

  const facebookAffId = "inf_44cca61c-34d4-4c88-99ff-697f7d4d714e";

  return normalized.map((p) => {
    if (!p.productUrl) return { ...p, tracked: false };
    const url = new URL(p.productUrl);
    url.searchParams.set("affid", facebookAffId);
    url.searchParams.set("marketplace", "FLIPKART");
    return { ...p, productUrl: url.toString(), tracked: true };
  });
}
