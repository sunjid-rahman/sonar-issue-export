package org.issueexport;

import org.sonar.api.Plugin;

/** Entry point, named by Plugin-Class in the jar manifest. */
public class IssueExportPlugin implements Plugin {
  @Override
  public void define(Context context) {
    context.addExtension(IssueExportPages.class);
  }
}
