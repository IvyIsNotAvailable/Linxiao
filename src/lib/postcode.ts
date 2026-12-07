export interface PostcodeHit {
  postcode: string;
  lat: number;
  lng: number;
  country: string;
}

const FULL_POSTCODE = /^[A-Z]{1,2}\d[A-Z\d]?\d[A-Z]{2}$/;

export async function lookupPostcode(input: string): Promise<PostcodeHit> {
  const compact = input.toUpperCase().replace(/\s+/g, "");
  if (!FULL_POSTCODE.test(compact)) {
    throw new Error("请输入完整英国邮编，例如 SW1A 1AA。");
  }
  let response: Response;
  try {
    response = await fetch(`https://api.postcodes.io/postcodes/${compact}`);
  } catch {
    throw new Error("邮编服务暂时连不上，请稍后再试。");
  }
  if (response.status === 404) throw new Error("没有找到这个邮编。");
  if (!response.ok) throw new Error("邮编查询没有成功，请再试一次。");
  const body = (await response.json()) as {
    result?: { postcode?: string; latitude?: number; longitude?: number; country?: string };
  };
  const result = body.result;
  if (!result || typeof result.latitude !== "number" || typeof result.longitude !== "number") {
    throw new Error("邮编查询没有返回坐标。");
  }
  return {
    postcode: result.postcode || compact,
    lat: result.latitude,
    lng: result.longitude,
    country: result.country || "",
  };
}

export function outsideEnglandNote(country: string): string | null {
  if (!country || country === "England") return null;
  const place: Record<string, string> = {
    Scotland: "苏格兰",
    Wales: "威尔士",
    "Northern Ireland": "北爱尔兰",
  };
  const name = place[country] || country;
  return `这个邮编在${name}。邻校目前只收录英格兰的公立学校，附近可能没有结果。`;
}
