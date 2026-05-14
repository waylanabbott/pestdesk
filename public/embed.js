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

  var chatIconUri = "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>');
  var closeIconUri = "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>');

  var style = document.createElement("style");
  style.textContent =
    "#pestdesk-toggle{position:fixed;bottom:80px;right:20px;z-index:99998;width:56px;height:56px;border-radius:50%;background:" + brandColor + ";color:#fff;border:none;cursor:pointer;box-shadow:0 4px 12px rgba(0,0,0,.15);transition:transform .2s,box-shadow .2s;padding:0}" +
    "#pestdesk-toggle:hover{transform:scale(1.05);box-shadow:0 6px 20px rgba(0,0,0,.25)}" +
    "#pestdesk-toggle .pestdesk-icon{display:block;width:28px;height:28px;margin:auto;background-size:contain;background-repeat:no-repeat;background-position:center}" +
    "#pestdesk-frame{position:fixed;bottom:148px;right:20px;z-index:99999;width:380px;height:600px;max-height:calc(100vh - 168px);border:none;border-radius:16px;box-shadow:0 8px 30px rgba(0,0,0,.12),0 0 0 1px rgba(0,0,0,.05);overflow:hidden;opacity:0;transform:translateY(12px) scale(.96);transition:opacity .2s ease,transform .2s ease;pointer-events:none}" +
    "#pestdesk-frame.pestdesk-open{opacity:1;transform:translateY(0) scale(1);pointer-events:auto}" +
    "@media(max-width:440px){#pestdesk-frame{width:calc(100vw - 24px);right:12px;bottom:80px;height:calc(100vh - 100px)}}";
  document.head.appendChild(style);

  var btn = document.createElement("button");
  btn.id = "pestdesk-toggle";
  btn.setAttribute("aria-label", "Open chat");

  var icon = document.createElement("span");
  icon.className = "pestdesk-icon";
  icon.style.backgroundImage = "url(\"" + chatIconUri + "\")";
  btn.appendChild(icon);
  document.body.appendChild(btn);

  var iframe = document.createElement("iframe");
  iframe.id = "pestdesk-frame";
  iframe.src = baseUrl + "/widget/" + encodeURIComponent(companyId) + (brandColor !== "#18181b" ? "?color=" + encodeURIComponent(brandColor) : "");
  iframe.title = "Chat with us";
  iframe.setAttribute("loading", "lazy");
  document.body.appendChild(iframe);

  btn.addEventListener("click", function () {
    isOpen = !isOpen;
    if (isOpen) {
      iframe.classList.add("pestdesk-open");
      icon.style.backgroundImage = "url(\"" + closeIconUri + "\")";
      btn.setAttribute("aria-label", "Close chat");
    } else {
      iframe.classList.remove("pestdesk-open");
      icon.style.backgroundImage = "url(\"" + chatIconUri + "\")";
      btn.setAttribute("aria-label", "Open chat");
    }
  });
})();
