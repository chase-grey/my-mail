# project guidance

## ui copy and voice

- Keep interface copy short, direct, and natural. It should sound like the product owner, not like generated marketing or explanatory prose.
- Do not add subtitles, eyebrow text, helper copy, empty-state commentary, or other explanatory text unless it communicates something the user actually needs in that moment.
- Remove filler such as “Do these when their moment fits. They won’t block other suggestions.” Do not explain behavior that is already obvious from the interface.
- Use lowercase text for all interface-authored titles, subtitles, headings, navigation labels, button labels, form labels, options, placeholders, and similar controls.
- Preserve the original casing of user-entered content, proper nouns, acronyms, and data from external systems.
- Prefer familiar, plain labels over clever, polished, motivational, or conversational copy.
- When new copy is necessary and the wording is not obvious, ask the product owner what they would say or offer a few short lowercase options for them to choose from. Use their answer as the voice reference for similar copy.
- Do not block straightforward implementation on a copy interview when an established label or existing product-owner phrasing already provides a clear answer.

## color

The only colors are the theme tokens at the top of `src/styles.css`: the neutrals and the one accent. No red, yellow, amber or green for errors, warnings, delete or success, and no new color tokens. Where something needs emphasis, use the accent or the text color. `src/styles.test.ts` fails on any other color.

The accent itself can be changed: settings has a swatch for the app's color and one for a color of my own, mixed on three sliders or typed as hex, kept on the device (`src/accent.ts`, `AccentPicker`; the pattern is `~/.claude/patterns/custom-accent.md`). Style against `--accent` and `--on-accent` only, never the default's hex, so everything follows it. The picker's own swatches and slider tracks are written in the component, the one place a color sits outside the tokens.

## one inbox

There is no junk folder. Every run moves what Outlook junked into the inbox before reading it (`rescueJunk`), and that mail goes through the same rules and sorting as the rest. Blocking is done with rules. Do not add a junk view, and do not read the inbox without emptying junk first.

Mail that came out of junk is marked (`fromJunk`, written onto the message beside the verdict so every device reads it), because who it says it is from cannot be trusted. It is never put away without a tap (`autoArchivable`) and never earns its sender a rule (`autoRuleSenders`); rules already there still run on it. Anything new that acts on mail without a tap, or trusts a sender, checks `fromJunk` first.

An open message in the inbox or search has `archive + rule` (`block`): it archives every conversation from that sender on the list and adds a rule that archives what they send next. One undo brings the mail back and removes the rule. No second rule is made when one already clears the sender.

## folders

The other folders are on one `folders` screen: `sent`, `drafts`, `archive`, `snoozed` and `deleted`, one at a time, newest first, opening on the one last looked at (`folderNames` in `src/data/mailProvider.ts`, `FoldersView`). The inbox and receipts keep their own screens, there is still no junk, and any other folder is reached through search. Sent mail and drafts are listed by who they are to. A draft opens in compose with what was written back in the fields (`splitDraft`); closing it untouched leaves it as it was. Everything else opens to its conversation, with `reply` and `move to inbox` (`forward` on sent mail) and the rest in the menu. A delete can be undone back to the folder it came from, and nothing done here is learned from as a decision about a sender. Do not add a folder to the navigation itself, and do not list folders the mailbox happens to have.

## inbox layout

The inbox is one list with one extra thing on top: a `needs me` section, its count beside the heading. All other mail follows below it with no heading and no category name. There is no `probably fine` group, no side by side columns, and no summary line of counts above the list. A check, sorting or loading more is shown only by the spinning check mail button: no `checking mail` or other status text, in the inbox or beside its title. An empty inbox says `inbox zero` as soon as it is known to be empty: on open when it was empty last time, and the moment a read comes back empty, with the check still running. The connect button never shows before the saved sign-in has been looked for. On a phone the line above the list is there only when it holds `archive all`. Do not leave an empty row between the title and the mail. Nothing else may appear above the list or change its height while mail is being cleared: rules to add are offered on the rules screen, never in the inbox. `rules` in the navigation carries no count; only `inbox` does.

## needs me gets shorter as I work

A check never brings other mail in to take the place of what was cleared. A full check reads the inbox back to the oldest mail already on the list and no further (`depthOf`); it does not read by count. Older mail comes only from the end of the list, which loads the next page by itself (see `loading more`). Mail a model is about to sort waits below needs me until its verdict lands, and joins needs me only if the verdict says so (`pending`). Mail no model will sort (sorting off, a failed call) counts as needs me. A flag or high importance never waits.

## loading more

No list has a `load more` button. Inbox, search, folders and receipts ask for the next page on their own when the scroll gets near the end of the list, or straight away when few rows are left (`NearEnd` in `src/views/NearEnd.tsx`). It measures against whatever scrolls: the page on a phone, the list's own column from 60rem up. Only a failed load leaves a button (`try again`), so a failure is not retried in a loop. A new list that pages uses `NearEnd`; do not add a button that loads the next page.

## buttons on mail

A button never changes what it is, and the actions always come in one order: `reply`, `to do`, `snooze`, `archive`, `archive + rule`, then `reply all`, `forward`, `delete` and `archive everything else` (`mailActs` in `src/views/InboxView.tsx`). Mail with more than one other person on it leads with `reply all` and the plain `reply` joins the rest. Each has an icon. There is no `keep in inbox`, `flag`, `unsubscribe` or `always do this for the sender` on inbox mail.

On a phone every inbox row has `archive` and `archive + rule`, one over the other in that order, in the same spot (`to do` is a swipe, see `swipes`); the verdict only marks `archive`, and the open message under a row adds the rest without repeating those two. From 60rem up the rows and the reading pane have no buttons: one bar across the top of the inbox has them, and the wider the bar, the more of the rest come out of the menu, in order (`extrasThatFit`). The bar acts on whatever is filled with the accent colour: the open message, or the rows highlighted with shift and click. There are no tick boxes. `archive all` lives at the end of that bar; with rows highlighted it reads `archive all but these` and leaves them. Do not put a button on a row whose label depends on the message, and do not repeat the bar's buttons over the message. The one exception is a sign-in code (see `codes`).

## codes

Mail with a sign-in or verification code in it (`codeOf` in `src/domain/codes.ts`, a pattern check, no model) is held: it sits at the top of `needs me` until I archive it. Nothing puts it away for me. A rule that archives, files, deletes or makes a task passes over it, the sender's history does not settle it, the sorter does not auto-archive it, and no model is paid to sort it (`holdsCode`, `codeTriage`). The rules written to Outlook carry an exception for the same words (`codeWords`), because Outlook runs them while the app is closed. Once the mail is old (`isOld`) it is mail like any other. Anything new that archives mail without a tap checks `holdsCode` first.

The row shows the code where the preview line would be, and pressing it copies it, on a phone and on a wide screen alike. It is the only thing on a row that depends on the message. Do not add other per-message buttons to rows on the strength of it.

## threads

The inbox shows one row per conversation: its newest message, with a count when more of it is in the inbox. The row sits with the mail that needs me when any message in it does, not only the newest. What clears the row (archive, delete, snooze, keep, to do, a sent reply that archives) clears every inbox message in the conversation, and undo brings them all back. A message opened anywhere (inbox, search, folders, receipts) shows its whole conversation from every folder, sent mail included, newest first. Do not go back to one row per message, and do not add a place that opens a message without its conversation.

## where the scroll ends up

Clearing or closing an open message never leaves the screen somewhere else. On a phone, when the open row goes (archive, `archive + rule`, snooze, delete, to do, move to inbox) or is closed while its top is scrolled off the screen, the scroll follows it up and ends on the list where the row was, under the top bar (`Fold` and `closeDrift` in `src/ui.tsx`). From 60rem up the reading pane starts every message at its top (`Reader`). Every screen that opens mail gets both by using `Fold` for the message under a row and `Reader` for the pane; do not write a reading pane or an opening row by hand.

## reading a message

An open message is shown as it was written: its own markup, links and pictures, in a frame that cannot run scripts (`MailBody`). The text kept on a message in the list is cut down for the model and is only what shows when the real message cannot be fetched. Do not put that text in front of the reader as the message.

Opening mail tells its sender nothing. The frame loads pictures and fonts only from inside the message (`framePolicy`), so a tracking pixel is never fetched. Pictures from elsewhere load on opening only for people I know: senders whose mail I have replied to, kept, flagged, snoozed or made a task from (`knownSenders`), and never for mail that came out of junk (`loadsRemote`). For everyone else a message that asks for one has `load images` right above it, beside the `light mode` switch, which loads them for that message until the app is closed. Nothing else goes there and it has no caption. The frame never runs scripts: its sandbox (`frameSandbox`) has no `allow-scripts` and its policy no `script-src`, and `mailHtml.test.ts` fails if either changes. Do not loosen the policy for every sender, and do not add another way to mark a sender as known.

In dark mode every message is darkened, whatever colours it was sent with. Each one has a `light mode` switch right above it for the message that cannot be read dark, and `dark mode` to switch back. In light mode mail is shown as sent and there is no switch (`mailLook`). Mail that was sent dark is left as it is. Do not show mail on a white card in dark mode unless that switch was used.

## attachments

An open message shows what came with it, wherever it is opened: the files in a row above the message, each with its name and size and a thumbnail when it is a picture, and a press downloads it (`FileRow` in `src/views/MailBody.tsx`). A picture the message sets in its own text shows there, in the text, and is not listed again; any other picture is listed, so nothing that was sent goes unseen (`placeAttachments`). These come from the mailbox, not from the sender, so they load for anyone and need no `load images`. A file is only ever downloaded: do not open one inside the app, where a page among the files could act as the app. A row in any list (inbox, search, folders, receipts) names the files on its mail on a line under the summary (`FileNames`, `namedFiles`); it does not say `attachment`. The list of files is read only for a message that has some, and only names and sizes until a picture is shown or a file is pressed.

## compose

All mail is written in one screen (`Compose`): new message, reply, reply all, forward. Nothing sends the user to Outlook to finish a message. Do not add a second place that writes or sends mail, and do not add a link out to Outlook for something compose can do. Closing compose keeps what was written as an Outlook draft; only `discard` throws it away.

## chat

An open message has a `chat` link beside `find related`, wherever it is opened. It opens My Brain's personal chat about that conversation (`brainChatUrl`), passing the message id and nothing else. There is no chat in this app: do not build one here, and do not put any of a message's text in the link.

## archiving many

The inbox has two ways to archive in bulk, and both go through `sweep` in `src/views/InboxView.tsx`: `archive all` (at the end of the bar from 60rem up, where highlighted rows turn it into `archive all but these`; at the top of the list on a phone), and `archive everything else` among a message's actions. Archiving everything from one sender is `archive + rule`. Each clears whole conversations, leaves mail kept in the inbox alone, and offers undo for everything it moved. A new bulk action goes through `sweep` or `sweepOn`; do not add one that skips undo or touches kept mail.

`archive all`, `archive all but these` and `archive everything else` keep going (`sweepOn`, with `sweepStep` in `src/domain/threads.ts`): once the list is clear they load older mail and archive that too, page after page, until the mailbox has no more. That is how years of mail get cleared in one press. What was highlighted or named stays through every page, and so does mail that arrived after the press. The toast counts what has gone and has `stop`; when the run ends, by itself or by `stop`, one `undo` brings back everything it moved. Pages loaded this way are never sent to a model. Do not make these stop at the loaded list again, and do not let a run go on without `stop` on screen.

## archived mail is read

Nothing sits unread in the archive or the receipts folder. Every way mail is put away marks it read first: a tap, a bulk archive, clean up, a rule run by the app, auto-archive, a sent reply, a task (`file` and `fileMany` in `src/data/mailProvider.ts`), and the rules written to Outlook carry `markAsRead` (`compileRule`). An undo brings back as unread what was unread. Snoozed and deleted mail is left as it was. A new way to archive goes through `archive`, `archiveMany` or the receipts calls, never a bare `move`.

## to do

Chase, 2026-12-09. `to do` on one conversation opens my brain on a new task filled in from the email (`brainTask` in `src/App.tsx`, `brainTaskUrl`), and archives the conversation here with an undo. Only the message id rides in the link. My brain is where the task is named and its details set, so nothing is asked here and my-mail makes no task of its own. The task is made here instead, named on a sheet and left in To Do for my brain to sort, only when my brain has no address in settings or its window would not open. Several conversations at once, and a rule that makes a task, still go straight to To Do unsorted. A link to my brain goes through `besideThisApp`.

## new mail

Mail should show up about as fast as it does in Outlook. While the app is on screen it asks for new mail every few seconds (`peek`), and again the moment it comes back to the screen. What arrives is shown as soon as the rules have had their say, before any model sorts it; sorting then relabels it or takes it away. Do not hold fetched mail off screen until sorting finishes, and do not put a wait in front of the look for new mail. The quiet look changes nothing on screen when nothing came, and it stays one small request (`glance`: ids and the junk count, no bodies); full messages are fetched only once it finds something.

## model spend

Mail older than thirty days is never sent to Jev or Claude (`isOld`). It gets a free verdict and waits below needs me with the rest of the inbox; whatever it once asked for, the moment has passed. A verdict a model was paid for is kept: a failed call later in the same run does not throw it away, and what cleanup learns about a sender is remembered. Do not add a model call that runs on every message, on every scan, or on every device without a cheaper source in front of it.

A key on its own starts nothing. Jev sorts mail by itself only once `sort mail with ai` is on (`aiSorts`), and an anthropic key never sorts: I turn it on, or it turns itself on the first time the inbox is down to 200 or fewer, and a no from me is never overridden. Until then a key answers only what is tapped (a draft, a search). A backlog is cleared first, with rules and clean up, which need no model. Anything new that runs a model without a tap goes behind the same check.

One device pays for a message, not each of them. The whole verdict, summary included, is written onto the message (`setVerdict`) and read back with the mail, so another device shows it without asking a model. A device nobody is using (`document.hasFocus()` is false) shows new mail at once but leaves it unsorted for twenty seconds, then reads it again and sorts only what still has no verdict; picking the device up sorts it straight away. Do not keep part of a verdict on one device only, and do not let an idle device race the one in use.

## errors

An error is written in settings and nowhere else in the app, at the top of the settings screen; settings wears the dot while there is one. The inbox, rules and clean up never show a background failure. What stays where it happened is the answer to something just tapped on that screen: a send that failed in compose, a search that failed, the connect button before there is a mailbox. Jev being out of reach is a standing fact of some networks (Epic's blocks the relay), so settings says it and there is no dot.

## claude only on a tap

Claude never runs on its own. It answers a tap and nothing else: `summarize` on an open message, `draft for me`, `improve` and `better draft` in compose, `find related`, and search. No summary is written for mail that needs me unless I ask for one. Only Jev sorts by itself, and only with `sort mail with ai` on. When Jev cannot be reached, mail it would have sorted stays unsorted until a device that can reach it opens the inbox; Claude is not used in its place. Do not add a Claude call that a check, a timer, or new mail can start.

## committing and deploying

When a task is finished, commit the files you edited by name and push to main without asking. The push deploys the site.

## swipes

What a sideways swipe on an inbox row does is a setting, one for each direction (`swipeRight`, `swipeLeft` in `src/settings.ts`): archive, to do, snooze, delete or nothing. Out of the box right archives and left, in from the right edge, makes a to do. A swipe runs the same handler as the button for that action; do not hard-code what a direction does.

## desktop

- Any screen that lists messages (inbox, search, folders, receipts) uses the list with a reading pane beside it from 60rem up. From 60rem up each conversation in the list is its own card, and the open message is a card beside them, sized to the message rather than stretched across the screen. The card whose message is open is filled solid with the accent colour and lifted; a tint is not enough. Do not go back to rows joined in one box or a reading pane flush to the edges.
- The inbox is saved on the device and shown on open while the mailbox is checked in the background. A check never blanks or blocks the list; the spinning check mail button alone says it is running. There is no loading bar; do not add one.
- A new deploy reaches an open tab or installed window on its own (`src/appUpdate.ts`, the pattern in `~/.claude/patterns/app-update.md`). The app reloads onto it at a quiet moment: off screen, just reopened and not yet touched, or left alone for five minutes. It never reloads over an open sheet, a draft, or a screen that called `holdUpdates`, and it comes back to the screen it left. Until the reload happens, settings wears a dot and its button restarts onto the new build. Do not reload any other way, and do not rely on a manual refresh.
- Check layout changes in `dev/preview.html` at 3438x1440 and 1440x900 as well as the phone. Every screen is in the preview; add new ones to it.

## not noise

A sender I mark `not noise` in clean up is kept in `noRules` in `automation.json`, on every device. Nothing suggests that sender for a rule again: clean up lists it with everyone else (`likelyNoise`), the inbox offers no rule for it (`suggestRules`), and the sorter makes it none (`autoRuleSenders`). Anything new that suggests or makes a rule for a sender checks `noRules` first.

## promo gets a rule

Mail sorted as promo is archived and its sender given an archive rule without a tap, whatever the auto-archive setting says: in the inbox when the sorter is sure (`clearsItself`, `autoRuleSenders`), and in clean up when Jev is sure about the sender (`promoSenders`), where all their mail is archived with the rule. The setting only adds newsletters and receipts. `sureAt` is the bar for both. Never for a sender I know, one marked `not noise`, one whose rule I removed, mail out of junk, flagged mail, or mail holding a code. Do not go back to offering the rule for me to press.

Clean up says what was made: `rules made`, at the top, lists the rules made on their own in the last week (`recentAutoRules`), then they are only on the rules screen. One made this visit has `undo`, which brings the mail back; an earlier one has `remove rule`. Either way the sender is kept in `noRules` and is not given another.

## clean up holds still

Acting on a sender in clean up moves nothing else on the screen. The row stays where it is and stays the size it was: its chip and buttons keep their room under `undo`, the confirmation is one line, and the row holds the height it had when it was pressed. A sender stays in the section it was first listed in until the next scan, and the old mail card stays for the visit once it has been shown. Do not remove a row, change its height, move it between sections, or add or take away anything above the lists in answer to a press. Check a change here by measuring the rows below the one pressed, on the phone and both desktop sizes. `rules made` does not hold to this yet: `undo` and `remove rule` there still take the row away.

## old mail

Mail older than 30 days (`oldAfterDays` in `src/domain/triage.ts`) asks for nothing. It never counts as needs me, is never read by a model, and a rule never flags it or makes a task of it. Anything new that surfaces mail or acts on it goes through `isOld` first. Chase can still flag or make a task of an old message by hand.

Clean up archives all of it in one press (`old mail`, `oldMail` in `src/domain/cleanup.ts`): read or unread, everything past the cutoff except what is flagged, with an undo that lasts until the next scan. Do not narrow that sweep to read mail; a backlog is mostly unread.

## the quarterly

Chase, 2026-12-10. The quarterly is his list of what went well and what did not in how the AI that builds his apps works with him (`~/.claude/quarterly-review.md` on the work pc), never a screen or a change to an app. An issue filed from my brain can carry a note for it as a block of its own (`For the quarterly (miss):` and his words quoted under it), and the fixer writes that block into the list (`scripts/quarterly.mjs`, the same file in my-brain and workout-tracker): the script, never the model, whose fence is what it was. An issue that is only a note is written down and closed. `scripts/quarterly.test.mjs` holds this; the whole of it is in my-brain's `AGENTS.md` under issues and the fixer.
