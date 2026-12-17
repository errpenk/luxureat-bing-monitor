# 换电脑后如何更新 LuxurEat Bing

只查看榜单时，直接打开[监控页](https://errpenk.github.io/luxureat-bing-monitor/)即可。要在新电脑上发布更新，请完成以下一次性配置。旧电脑上的登录信息无需复制。

## 1. 下载并登录

安装桌面版 [Google Chrome](https://www.google.com/chrome/)、[Node.js](https://nodejs.org/)（22 或更高版本）和 [GitHub CLI](https://cli.github.com/)。下载并解压 [LuxurEat-Bing.zip](https://github.com/errpenk/luxureat-bing-monitor/releases/latest/download/LuxurEat-Bing.zip)。

在包含 `setup.mjs` 的文件夹打开终端或 PowerShell，依次运行以下两条命令。第一条按提示在浏览器登录有权写入 `errpenk/luxureat-bing-monitor` 的 GitHub 账号。已经登录可直接运行第二条。

```sh
gh auth login --hostname github.com --web
node setup.mjs
```

安装程序会校验发布权限和公钥，并在当前用户的应用目录安装本地助手。无需 Codex、npm install 或手填 Token。

## 2. 加载扩展

在 Chrome 地址栏输入 `chrome://extensions/`，开启「开发者模式」，点击「加载未打包的扩展程序」。选择安装程序最后打印的 **extension** 文件夹。Mac 的文件选择框可按 **⌘⇧G** 粘贴路径。

| 系统 | Chrome 应加载的目录 |
| --- | --- |
| macOS | `~/Library/Application Support/LuxurEat Bing/extension` |
| Windows | `%LOCALAPPDATA%\LuxurEat Bing\extension` |
| Linux | `~/.config/LuxurEat Bing/extension`，以安装时打印的路径为准 |

确认「LuxurEat · Bing」已启用。保留该目录并保持开发者模式开启。加载安装目录中的扩展后，可以删除下载的 ZIP 和解压目录。

## 3. 每周更新

在同一个 Chrome 用户配置中登录 [Bing 站长工具](https://www.bing.com/webmasters/searchperf?siteUrl=https://luxureat.cn)，确认有权查看 luxureat.cn。重新打开[监控页](https://errpenk.github.io/luxureat-bing-monitor/)，输入看板密码，保留两个预填链接并点击 **Aggiorna**。出现 **Rapporto aggiornato e pubblicato.** 即已发布。其他设备刷新即可查看。

如需升级或重装 Node.js、GitHub CLI 后路径发生变化，重新运行 `node setup.mjs`，在扩展管理页重新加载「LuxurEat · Bing」，再刷新监控页。无需转移 Cookie、GitHub 登录文件或旧电脑的配置路径。
