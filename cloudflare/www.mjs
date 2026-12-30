// www.opencam.app sends visitors to the same page on opencam.app.
export default {
  fetch(request) {
    const url = new URL(request.url);
    return Response.redirect("https://opencam.app" + url.pathname + url.search, 301);
  },
};
