Paseo's default workspace list, with projects and workspaces that sort themselves.

The project you used last moves to the top, and so does the workspace you used last inside it. Everything else looks and works like the default list: icons, status marks, pull requests, checks, services, pins and folding.

## Setup

Paseo 0.22.4 or later is required. After installing, choose **Auto-sort projects** under **Settings → Sidebar → Sidebar view**. Choose **Default view** there to go back.

## Sorting

The sort button beside **Workspaces** has one setting for projects and one for workspaces. Each can be:

- **Last prompt** (the default): the latest prompt you sent. A new workspace counts from its creation until its first prompt.
- **Status change**: when an agent last started, finished or asked for something.
- **Created**: newest first.
- **Name**: A to Z.

A project takes the position of its first workspace in that order. Projects without workspaces come last. The time on each row is the one the list is sorted by.

## What it shows

- Pinned workspaces at the top, then projects. The same repository on several hosts is one project, as in the default list.
- Each workspace's status, host, pull request, checks, running service and labels. Hosts are named when you have more than one.
- Seven workspaces per project, plus any that are not done. **Show more** lists the rest.

Right-click a workspace, or use its menu button, to copy its path or branch, rename, pin or archive it. When archiving would delete unsaved work, Paseo's warning is shown first.

Sorting and folded sections are saved on your device. The plugin has no server component and contacts only your own Paseo hosts.

## Limitations

- Marking as unread, editing labels, selecting several workspaces, drag ordering and the default list's display filters are not available.
- Host icons and label colors are not available to plugins, so every host has a server icon and labels are gray.
- If the app starts while a host is offline, that host's projects are listed separately until it connects.
