package org.issueexport;

import org.sonar.api.web.page.Context;
import org.sonar.api.web.page.Page;
import org.sonar.api.web.page.Page.Qualifier;
import org.sonar.api.web.page.Page.Scope;
import org.sonar.api.web.page.PageDefinition;

/** Adds "Export issues" to the global menu and to each project's menu. */
public class IssueExportPages implements PageDefinition {
  @Override
  public void define(Context context) {
    context
      .addPage(Page.builder("issueexport/global")
        .setName("Export issues")
        .setScope(Scope.GLOBAL)
        .build())
      .addPage(Page.builder("issueexport/project")
        .setName("Export issues")
        .setScope(Scope.COMPONENT)
        .setComponentQualifiers(Qualifier.PROJECT)
        .build());
  }
}
