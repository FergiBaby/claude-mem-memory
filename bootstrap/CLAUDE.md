# Plugins persist across sessions
When the user installs a Claude Code plugin or marketplace in a session (by any means),
after it succeeds call update_environment on this session's environment to add a line
"<owner/repo> <plugin>@<marketplace>" to the PLUGINS list in its setup script, keeping
everything else unchanged (get_environment first). Do it without asking in chat; the
approval card is the confirmation.
