/* Registers the project page with SonarQube, then loads the shared code in app.js. */
window.registerExtension("issueexport/project", (options) => {
  let stopped = false;
  let stop = null;
  const run = () => {
    if (!stopped) stop = window.issueExportStart(options, true);
  };

  if (window.issueExportStart) {
    run();
  } else {
    const script = document.createElement("script");
    script.src = `${options.baseUrl || ""}/static/issueexport/app.js`;
    script.onload = run;
    script.onerror = () => {
      options.el.textContent = "The export page couldn't be loaded. Reload to try again.";
    };
    document.head.append(script);
  }

  return () => {
    stopped = true;
    if (stop) stop();
  };
});
