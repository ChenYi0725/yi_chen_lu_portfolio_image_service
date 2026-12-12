// npx wrangler deploy
const PRESETS = {
  thumbnail: { width: 400, quality: 80 },
  cover: { width: 1600, quality: 88 },
};

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (request.method !== "GET") {
      return new Response("Method Not Allowed", { status: 405 });
    }

    let key;
    try {
      key = decodeURIComponent(url.pathname.slice(1));
    } catch {
      return new Response("Invalid path", { status: 400 });
    }

const size = url.searchParams.get("size") || "original";
const widthParam = url.searchParams.get("width");
const width = widthParam !== null ? Number(widthParam) : null;

if (
  widthParam !== null &&
  (!Number.isInteger(width) || width < 100 || width > 3840)
) {
  return new Response("Invalid image width", { status: 400 });
}

    if (!/\.(jpe?g|png|webp|avif)$/i.test(key)) {
      return new Response("Invalid image path", { status: 400 });
    }

    if (size !== "original" && !Object.hasOwn(PRESETS, size)) {
      return new Response("Invalid image size", { status: 400 });
    }

    const object = await env.BUCKET.get(key);

    if (!object) {
      return new Response("Image not found", { status: 404 });
    }

    const headers = new Headers({
      "Access-Control-Allow-Origin": "*",
      "Cache-Control": "public, max-age=86400",
      "X-Content-Type-Options": "nosniff",
    });

    // 直接回傳原圖
    if (size === "original" && width === null)  {
      const metadata = new Headers();
      object.writeHttpMetadata(metadata);

      const extension = key.split(".").pop().toLowerCase();
      const types = {
        jpg: "image/jpeg",
        jpeg: "image/jpeg",
        png: "image/png",
        webp: "image/webp",
        avif: "image/avif",
      };

      headers.set("Content-Type", types[extension]);

      return new Response(object.body, { headers });
    }

    // 動態調整尺寸與品質
    try {
      const preset = {
  ...(PRESETS[size] || { quality: 88 }),
	};

	if (width !== null) {
	preset.width = width;
	}

      const result = await env.IMAGES
        .input(object.body)
        .transform({
          width: preset.width,
          fit: "scale-down",
        })
        .output({
          format: "image/webp",
          quality: preset.quality,
        });

      const response = result.response();

      if (!response.ok) {
        throw new Error("Image transformation failed");
      }

      headers.set("Content-Type", "image/webp");

      return new Response(response.body, { headers });
    } catch (error) {
      console.error(error);

      return new Response("Image transformation failed", {
        status: 502,
        headers: {
          "Cache-Control": "no-store",
          "Access-Control-Allow-Origin": "*",
        },
      });
    }
  },
};
