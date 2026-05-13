(function () {
  var companyId = window.PESTDESK_COMPANY_ID;
  if (!companyId) {
    console.error("PestDesk: PESTDESK_COMPANY_ID is not set.");
    return;
  }

  var baseUrl =
    window.PESTDESK_APP_URL ||
    (document.currentScript && document.currentScript.src
      ? new URL(document.currentScript.src).origin
      : window.location.origin);

  var brandColor = window.PESTDESK_BRAND_COLOR || "#18181b";
  var isOpen = false;

  // Styles
  var style = document.createElement("style");
  style.textContent =
    "#pestdesk-toggle{position:fixed;bottom:80px;right:20px;z-index:99998;width:56px;height:56px;border-radius:50%;background:" + brandColor + ";color:#fff;border:none;cursor:pointer;display:flex;align-items:center;justify-content:center;box-shadow:0 4px 12px rgba(0,0,0,.15);transition:transform .2s,box-shadow .2s}" +
    "#pestdesk-toggle:hover{transform:scale(1.05);box-shadow:0 6px 20px rgba(0,0,0,.25)}" +
    "#pestdesk-toggle svg{width:24px;height:24px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}" +
    "#pestdesk-frame{position:fixed;bottom:148px;right:20px;z-index:99999;width:380px;height:600px;max-height:calc(100vh - 168px);border:none;border-radius:16px;box-shadow:0 8px 30px rgba(0,0,0,.12),0 0 0 1px rgba(0,0,0,.05);overflow:hidden;opacity:0;transform:translateY(12px) scale(.96);transition:opacity .2s ease,transform .2s ease;pointer-events:none}" +
    "#pestdesk-frame.pestdesk-open{opacity:1;transform:translateY(0) scale(1);pointer-events:auto}" +
    "@media(max-width:440px){#pestdesk-frame{width:calc(100vw - 24px);right:12px;bottom:80px;height:calc(100vh - 100px)}}";
  document.head.appendChild(style);

  var svgStyle = 'style="width:28px;height:28px;fill:none;stroke:#ffffff;stroke-width:2.5;stroke-linecap:round;stroke-linejoin:round;display:block !important;visibility:visible !important;opacity:1 !important"';
  var chatIcon =
    '<svg viewBox="0 0 24 24" ' + svgStyle + '><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path></svg>';
  var closeIcon =
    '<svg viewBox="0 0 24 24" ' + svgStyle + '><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>';

  // Toggle button
  var btn = document.createElement("button");
  btn.id = "pestdesk-toggle";
  btn.className = "pestdesk-trigger";
  btn.innerHTML = chatIcon;
  btn.setAttribute("aria-label", "Open chat");
  document.body.appendChild(btn);

  // Iframe
  var iframe = document.createElement("iframe");
  iframe.id = "pestdesk-frame";
  iframe.src = baseUrl + "/widget/" + encodeURIComponent(companyId) + (brandColor !== "#18181b" ? "?color=" + encodeURIComponent(brandColor) : "");
  iframe.title = "Chat with us";
  iframe.setAttribute("loading", "lazy");
  document.body.appendChild(iframe);

  // Toggle
  btn.addEventListener("click", function () {
    isOpen = !isOpen;
    if (isOpen) {
      iframe.classList.add("pestdesk-open");
      btn.innerHTML = closeIcon;
      btn.setAttribute("aria-label", "Close chat");
    } else {
      iframe.classList.remove("pestdesk-open");
      btn.innerHTML = chatIcon;
      btn.setAttribute("aria-label", "Open chat");
    }
  });
})();
