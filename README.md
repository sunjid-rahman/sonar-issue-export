# Issue Export for SonarQube

A SonarQube plugin that exports open issues to CSV. It adds an **Export issues** page to the global menu and to each project's menu.

## Features
- Export one project, or several at once as a ZIP or one combined CSV.
- Filter by severity, and optionally include security hotspots to review.
- Handles projects with more than 10,000 issues.
- Lists the most severe issues first, each with a link back to SonarQube.
- Shows which projects have never been scanned.

## Requirements
SonarQube Community Build 25.8 or later.

## Install
1. Download the `.jar` from [Releases](../../releases).
2. Copy it to `extensions/plugins` in your SonarQube folder.
3. Restart SonarQube.

To uninstall, delete the `.jar` and restart.

## Use
- **Several projects:** open **More > Export issues** in the top menu, select projects and click **Export**.
- **One project:** open the project and choose **Export issues** from its menu.

Columns: Project, Kind, Severity, Quality, File, Line, Message, Rule, Status, Effort, Assignee, Author, Tags, Created, Updated, Link.
Text that a spreadsheet could run as a formula gets a leading `'`.

## Privacy and permissions
The export runs in your browser with your own SonarQube permissions. The plugin only reads data through SonarQube's Web API and sends nothing to other servers. Exports can include author names and the locations of security problems, so share them with care.

## Build
Needs JDK 17+ and Maven: `mvn verify`. The plugin is created in `target/`.

## Support
Report bugs and ideas in [Issues](../../issues).

## License
[MIT](LICENSE). SonarQube is a trademark of SonarSource. This project is not affiliated with or endorsed by SonarSource.
