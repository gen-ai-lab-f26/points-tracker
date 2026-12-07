/** The marketing page is static (public/index.html, built with tasteskill); the app lives at /deals, /route, /onboarding. */
module.exports = {
  async rewrites() {
    return { beforeFiles: [{ source: '/', destination: '/index.html' }] };
  },
};
