import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Save } from 'lucide-react';
import { AppMenu, AutoSaveTabProvider, IconButton, flushAllAutoSaves } from '@doru/ui';
import { TargetDirectoryProvider, TargetNavigationProvider } from '@doru/ui/domain/targets';
import { ChatPanel, ChatSetupPlaceholder, EmptyEditorPage, WelcomePage } from '@doru/features';
import { Workbench, nls, type ActivityViewId } from '@doru/workbench';
import { setSystemLocale } from '@doru/platform';
import { suggestFocusPerson } from '@doru/core/layout';
import type { ProjectBinding } from '@doru/core';
import { SidebarView } from './components/SidebarView';
import { useChat } from './hooks/useChat';
import { useAiSettings } from './hooks/useAiSettings';
import { useProject } from './hooks/useProject';
import { useAppCommands } from './hooks/useAppCommands';
import { useNavigationHistory } from './hooks/useNavigationHistory';
import { useTabs } from './hooks/useTabs';
import { useTheme } from './hooks/useTheme';
import { useTreeData } from './hooks/useTreeData';
import type { NavigationLocation, ReachableLocation } from './navigation/state';
import { renderTab } from './tabs/registry';
import { createTargetOpener } from './tabs/openTarget';
import { SETTINGS_TAB_ID, TREE_TAB_ID, type TabRenderContext } from './tabs/types';

export function App() {
  const [projectPath, setProjectPath] = useState<string | null | undefined>(undefined);
  const [projectUntitled, setProjectUntitled] = useState(false);
  const [untitledName, setUntitledName] = useState<string | null>(null);
  const [activeView, setActiveView] = useState<ActivityViewId>('tree');
  const [searchFocusNonce, setSearchFocusNonce] = useState(0);
  const [treeFocusPersonId, setTreeFocusPersonId] = useState<string | null>(null);
  const [projectTransfer, setProjectTransfer] = useState(false);
  const [bindVersion, setBindVersion] = useState(0);

  const tree = useTreeData(projectPath);

  // The primary media link supplies the read-only avatar on the tree cards.
  // A project saved before the primary invariant existed may have no explicit
  // flag; the first linked photo is the effective main photo there.
  const personPhotos = useMemo(() => {
    const fallback = new Map<string, string>();
    const explicit = new Map<string, string>();
    for (const media of tree.media) {
      if (media.absolutePath === '') {
        continue;
      }
      for (const link of media.links ?? []) {
        if (link.targetType !== 'person') {
          continue;
        }
        const url = `doru-media://local/?path=${encodeURIComponent(media.absolutePath)}`;
        if (!fallback.has(link.targetId)) {
          fallback.set(link.targetId, url);
        }
        if (link.primary === true && !explicit.has(link.targetId)) {
          explicit.set(link.targetId, url);
        }
      }
    }
    return new Map([...fallback, ...explicit]);
  }, [tree.media]);
  const chat = useChat(projectPath, tree.refreshTree);
  const ai = useAiSettings();
  const tabs = useTabs(
    tree.persons,
    tree.families,
    tree.sources,
    tree.places,
    tree.repositories,
    tree.submitters,
    tree.addresses,
    tree.tasks,
    tree.titles,
    tree.media,
  );
  const suggestedTreeFocus = useMemo(
    () => suggestFocusPerson(tree.persons, tree.families) ?? null,
    [tree.persons, tree.families],
  );
  const effectiveTreeFocus = useMemo(
    () =>
      treeFocusPersonId !== null && tree.persons.some((person) => person.id === treeFocusPersonId)
        ? treeFocusPersonId
        : suggestedTreeFocus,
    [treeFocusPersonId, tree.persons, suggestedTreeFocus],
  );
  const openTabIds = useMemo(() => new Set(tabs.openTabs.map((tab) => tab.id)), [tabs.openTabs]);
  const openTarget = useMemo(() => createTargetOpener(tabs.open, tree), [tabs.open, tree]);
  const isNavigationReachable = useCallback<ReachableLocation>(
    (entry) => {
      if (!openTabIds.has(entry.tabId)) {
        return false;
      }
      if (entry.tabId !== TREE_TAB_ID) {
        return true;
      }
      // A tree location is valid only while its focus person still exists.
      // A focusless tree is valid only for an empty tree.
      return entry.treeFocusPersonId === null
        ? tree.persons.length === 0
        : tree.persons.some((person) => person.id === entry.treeFocusPersonId);
    },
    [openTabIds, tree.persons],
  );
  const navigationLocation = useMemo<NavigationLocation | null>(() => {
    if (tabs.activeTabId === null) {
      return null;
    }
    return {
      tabId: tabs.activeTabId,
      treeFocusPersonId: tabs.activeTabId === TREE_TAB_ID ? effectiveTreeFocus : null,
    };
  }, [tabs.activeTabId, effectiveTreeFocus]);
  const applyNavigation = useCallback(
    (target: NavigationLocation) => {
      tabs.setActiveTabId(target.tabId);
      if (target.tabId === TREE_TAB_ID) {
        setTreeFocusPersonId(target.treeFocusPersonId);
      }
    },
    // oxlint-disable-next-line react/exhaustive-deps -- the tabs hook object changes every render
    [tabs.setActiveTabId],
  );
  const navigation = useNavigationHistory(navigationLocation, isNavigationReachable, applyNavigation);
  const project = useProject(projectPath, tabs.ensureTreeTab);
  const theme = useTheme();
  const { commands, keybindings } = useAppCommands(project, tabs, tree, navigation);
  const [version, setVersion] = useState('');

  // A project switch starts a fresh navigation history. The effect runs after
  // the tab reset, so the new project's first tree location is the only entry.
  const resetNavigation = navigation.reset;
  const navigationProjectRef = useRef(projectPath);
  useEffect(() => {
    if (navigationProjectRef.current === projectPath) {
      return;
    }
    navigationProjectRef.current = projectPath;
    resetNavigation();
    setTreeFocusPersonId(null);
  }, [projectPath, resetNavigation]);

  useEffect(() => window.doru.onFlushAutosaves(() => flushAllAutoSaves()), []);

  useEffect(() => {
    const offTransfer = window.doru.onProjectTransfer(setProjectTransfer);
    const invalidate = () => window.doru.invalidateCloseFlush();
    document.addEventListener('input', invalidate, true);
    document.addEventListener('change', invalidate, true);
    return () => {
      offTransfer();
      document.removeEventListener('input', invalidate, true);
      document.removeEventListener('change', invalidate, true);
    };
  }, []);

  // A project transfer moves the store: block editing and blur the focused
  // field so its pending draft reaches the pre-transfer flush.
  useEffect(() => {
    document.body.toggleAttribute('inert', projectTransfer);
    if (projectTransfer) {
      const active = document.activeElement;
      if (active instanceof HTMLElement) {
        active.blur();
      }
    }
    return () => document.body.removeAttribute('inert');
  }, [projectTransfer]);

  // The main process keeps the transfer barrier until this acknowledgement;
  // the effect runs after the new project binding has been committed.
  useEffect(() => {
    if (bindVersion === 0) {
      return;
    }
    window.doru.acknowledgeProjectTransfer();
  }, [bindVersion]);

  useEffect(() => {
    void window.doru.getAbout().then((info) => {
      setVersion(info.version);
      // Regional settings (the first day of the week) follow the OS, not the
      // app UI language.
      setSystemLocale(info.systemLocale);
    });
  }, []);

  // Re-read the theme list whenever the Settings tab opens: user themes are
  // plain files in <userData>/themes and may appear/change at any time.
  // A configured local provider also quietly refreshes its model list.
  const settingsWasOpenRef = useRef(false);
  useEffect(() => {
    const isSettings = tabs.activeTabId === SETTINGS_TAB_ID;
    if (isSettings && !settingsWasOpenRef.current) {
      void theme.refreshThemes();
      ai.refreshModelsOnSettingsOpen();
    }
    settingsWasOpenRef.current = isSettings;
    // oxlint-disable-next-line react/exhaustive-deps -- stable callbacks; the hook object changes every render
  }, [tabs.activeTabId, theme.refreshThemes, ai.refreshModelsOnSettingsOpen]);

  const startProject = useCallback(
    async (info: ProjectBinding) => {
      // The autosave flush runs against the current render's project path;
      // a transfer barrier guarantees it is clean before this reset. A failed
      // flush keeps the tabs (and their drafts) on the old binding rather than
      // letting a project switch unmount them.
      if (!(await tabs.resetToTree())) {
        return;
      }
      setTreeFocusPersonId(null);
      setProjectPath(info.path);
      setProjectUntitled(info.untitled);
      setUntitledName(info.untitled ? info.name : null);
      setBindVersion((current) => current + 1);
    },
    // oxlint-disable-next-line react/exhaustive-deps -- the tabs hook object changes every render
    [tabs.resetToTree],
  );

  useEffect(() => {
    void window.doru.getCurrentProject().then((binding) => {
      if (binding) {
        void startProject(binding);
      } else {
        setProjectPath(null);
        setProjectUntitled(false);
        setUntitledName(null);
      }
    });
  }, [startProject]);

  useEffect(() => {
    return window.doru.onProjectBound((info) => {
      void startProject(info);
    });
  }, [startProject]);

  useEffect(() => {
    return window.doru.onMenuCommand((commandId) => {
      // Native macOS menu items execute the same renderer commands as the
      // in-window menu and the keybindings; they are registered by App and
      // the Workbench on the shared CommandService.
      void commands.execute(commandId).catch(() => undefined);
    });
  }, [commands]);

  const handleSelectView = useCallback(
    (view: ActivityViewId) => {
      setActiveView(view);
      if (view === 'search') {
        // Every selection of the Search view — the icon and the shortcut —
        // asks the sidebar to put the caret into the query field.
        setSearchFocusNonce((nonce) => nonce + 1);
      }
      if (view === 'tree' && projectPath) {
        tabs.openStatic.tree();
      }
    },
    // oxlint-disable-next-line react/exhaustive-deps -- the tabs hook object changes every render
    [tabs.openStatic.tree, projectPath],
  );

  /** Opens the person editor and refocuses the tree canvas on that person. */
  const openPersonAndFocus = useCallback(
    (personId: string) => {
      tabs.open.person(personId);
      setTreeFocusPersonId(personId);
    },
    // oxlint-disable-next-line react/exhaustive-deps -- the tabs hook object changes every render
    [tabs.open.person],
  );

  const tabContext: TabRenderContext = {
    tree,
    tabs,
    projectPath,
    personPhotos,
    treeFocusPersonId: effectiveTreeFocus,
    onFocusPerson: setTreeFocusPersonId,
    openPersonAndFocus,
    theme,
    ai,
    project,
    version,
  };

  const editor =
    projectPath === undefined ? null : tabs.openTabs.length === 0 ? (
      projectPath === null ? (
        <WelcomePage
          recent={project.recent}
          onCreateProject={() => void project.createProject()}
          onOpenProject={() => void project.openProject()}
          onOpenRecent={(path) => void project.openProject(path)}
          onRemoveRecent={(path) => void project.removeRecent(path)}
        />
      ) : (
        // All tabs closed with a project open: show the wordmark and the
        // keyboard shortcuts instead of the welcome screen.
        <EmptyEditorPage platform={window.doru.platform} />
      )
    ) : (
      <div className="editor-stack">
        {tabs.openTabs.map((tab) => (
          <div key={tab.id} className={tab.id === tabs.activeTabId ? 'editor-pane active' : 'editor-pane'}>
            <AutoSaveTabProvider tabId={tab.id}>
              <TargetDirectoryProvider data={tree}>
                <TargetNavigationProvider openTarget={openTarget}>
                  {renderTab(tab.id, tabContext)}
                </TargetNavigationProvider>
              </TargetDirectoryProvider>
            </AutoSaveTabProvider>
          </div>
        ))}
      </div>
    );

  if (projectPath === undefined) {
    return null;
  }

  return (
    <>
      <style id="doru-builtin-theme">{theme.builtinThemeCss}</style>
      <Workbench
        commands={commands}
        keybindings={keybindings}
        title={
          projectPath
            ? projectUntitled
              ? `${untitledName ?? projectName(projectPath)} •`
              : projectName(projectPath)
            : nls.t('app.name')
        }
        platform={window.doru.platform}
        navigation={{
          canGoBack: navigation.canGoBack,
          canGoForward: navigation.canGoForward,
          onGoBack: navigation.goBack,
          onGoForward: navigation.goForward,
        }}
        titleMenu={
          window.doru.platform === 'darwin' ? undefined : (
            <AppMenu
              commands={commands}
              platform={window.doru.platform}
              onMenuAction={(action) => void window.doru.menuAction(action)}
            />
          )
        }
        titleActions={
          projectUntitled ? (
            <IconButton
              className="title-bar-action"
              size="md"
              label={nls.t('workbench.saveProject')}
              icon={<Save size={16} aria-hidden="true" />}
              onClick={() => void project.saveProject()}
            />
          ) : undefined
        }
        sidebar={
          <SidebarView
            activeView={activeView}
            canCreate={projectPath !== null}
            searchFocusNonce={searchFocusNonce}
            activeTabId={tabs.activeTabId}
            persons={tree.persons}
            families={tree.families}
            facts={tree.facts}
            sources={tree.sources}
            media={tree.media}
            citations={tree.citations}
            places={tree.places}
            repositories={tree.repositories}
            submitters={tree.submitters}
            addresses={tree.addresses}
            titles={tree.titles}
            tasks={tree.tasks}
            associations={tree.associations}
            onOpenPerson={openPersonAndFocus}
            onOpenMedia={tabs.open.media}
            onOpenFamily={tabs.open.family}
            onOpenSource={tabs.open.source}
            onOpenPlace={tabs.open.place}
            onOpenRepository={tabs.open.repository}
            onOpenSubmitter={tabs.open.submitter}
            onOpenAddress={tabs.open.address}
            onOpenTitle={tabs.open.title}
            onNewTitle={tabs.openNew.title}
            onNewPerson={tabs.openNew.person}
            onNewPlace={tabs.openNew.place}
            onNewMedia={() => void tree.addStandaloneMedia()}
            onNewMediaUrl={tree.addStandaloneMediaUrl}
            onNewSource={tabs.openNew.source}
            onNewRepository={tabs.openNew.repository}
            onNewSubmitter={tabs.openNew.submitter}
            onNewAddress={tabs.openNew.address}
            onOpenTask={tabs.open.task}
            onNewTask={tabs.openNew.task}
          />
        }
        activeView={activeView}
        onSelectView={handleSelectView}
        editor={editor}
        agentChat={
          ai.settings === null ? null : ai.settings.configured ? (
            <ChatPanel
              messages={chat.chatMessages}
              busy={chat.chatBusy}
              sessions={chat.sessions}
              activeSessionId={chat.activeSessionId}
              onSend={(text) => void chat.sendChatMessage(text)}
              onStop={chat.cancelChat}
              onSelectSession={(id) => void chat.switchSession(id)}
              onNewSession={() => void chat.newSession()}
              onDeleteSession={(id) => void chat.deleteSession(id)}
              onCopy={(text) => void window.doru.copyText(text)}
              onOpenLink={(url) => void window.doru.openExternal(url)}
            />
          ) : (
            <ChatSetupPlaceholder onOpenSettings={tabs.openStatic.settings} />
          )
        }
        tabs={tabs.tabInfos}
        activeTabId={tabs.activeTabId}
        onSelectTab={tabs.setActiveTabId}
        onCloseTab={tabs.closeTab}
        onReorderTab={tabs.reorderTabs}
        onOpenSettings={tabs.openStatic.settings}
      />
    </>
  );
}

function projectName(path: string): string {
  const parts = path.split(/[\\/]/);
  const base = parts[parts.length - 1] ?? path;
  return base.toLowerCase().endsWith('.doru') ? base.slice(0, -5) : base;
}
