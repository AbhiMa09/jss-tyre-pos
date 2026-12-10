export default {
  async headers() {
    return [{
      source: "/api/:resource(products|customers|dashboard|brands)/:path*",
      headers: [{ key: "Cache-Control", value: "private, no-store" }],
    }];
  },
};
