# Installation instructions

Install the LuxurEat Bing setup kit only if you publish updates. To view the report, open the [dashboard](https://errpenk.github.io/luxureat-bing-monitor/) and enter the dashboard password.

## 1. Install the publishing assistant

1. Install [Google Chrome](https://www.google.com/chrome/), [Node.js](https://nodejs.org/) 22 or later, and [GitHub CLI](https://cli.github.com/).
2. Download and extract [LuxurEat-Bing.zip](https://github.com/errpenk/luxureat-bing-monitor/releases/latest/download/LuxurEat-Bing.zip).
3. Open Terminal or PowerShell in the folder containing `setup.mjs`.
4. Sign in to GitHub with an account that can write to `errpenk/luxureat-bing-monitor`. If you are already signed in, skip the first command.

```sh
gh auth login --hostname github.com --web
node setup.mjs
```

The installer verifies your GitHub permissions and the report encryption key, installs the assistant for your user account, and prints the extension folder path. You do not need Codex or a manually entered token.

## 2. Load the Chrome extension

Open `chrome://extensions/`, turn on **Developer mode**, and select **Load unpacked**. Choose the **extension** folder printed by the installer. On macOS, press **Command + Shift + G** in the folder picker to paste the path.

| System | Default extension folder |
| --- | --- |
| macOS | `~/Library/Application Support/LuxurEat Bing/extension` |
| Windows | `%LOCALAPPDATA%\LuxurEat Bing\extension` |
| Linux | `~/.config/LuxurEat Bing/extension` |

Keep **LuxurEat · Bing** enabled and leave Developer mode on. Keep the installed folder in place. Once Chrome has loaded the installed copy, you can delete the downloaded ZIP and its extracted files.

## 3. Publish a report

1. In the same Chrome profile, sign in to [Bing Webmaster Tools](https://www.bing.com/webmasters/searchperf?siteUrl=https://luxureat.cn) and confirm that you can view reports for luxureat.cn.
2. Open or reload the [dashboard](https://errpenk.github.io/luxureat-bing-monitor/), enter the password and select **Accedi** (Sign in).
3. Check the two prefilled links and select **Aggiorna** (Update). Wait for the confirmation that the report has been published. Refresh the dashboard on other devices to see the update.

## Updating the installation

To upgrade the assistant or fix a changed Node.js or GitHub CLI path, download the latest setup kit and run `node setup.mjs` again. Reload **LuxurEat · Bing** in Chrome and refresh the dashboard.

The assistant uses your GitHub username and GitHub's no-reply address for report commits. Your GitHub CLI credentials and Bing session stay on your computer.
