/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { Disposable, IDisposable } from '../../../../../../base/common/lifecycle.js';
import { URI } from '../../../../../../base/common/uri.js';
import { IContextMenuService } from '../../../../../../platform/contextview/browser/contextView.js';
import { IHoverService } from '../../../../../../platform/hover/browser/hover.js';
import { IInstantiationService } from '../../../../../../platform/instantiation/common/instantiation.js';
import { IKeybindingService } from '../../../../../../platform/keybinding/common/keybinding.js';
import { IConfigurationService } from '../../../../../../platform/configuration/common/configuration.js';
import { IContextKeyService } from '../../../../../../platform/contextkey/common/contextkey.js';
import { IOpenerService } from '../../../../../../platform/opener/common/opener.js';
import { IThemeService } from '../../../../../../platform/theme/common/themeService.js';
import { IViewPaneOptions, ViewPane } from '../../../../../browser/parts/views/viewPane.js';
import { IViewDescriptorService } from '../../../../../common/views.js';
import { IChatModel } from '../../../common/model/chatModel.js';
import { IAgentSession } from '../../agentSessions/agentSessionsModel.js';
import { AgentSessionsViewerOrientation, IAgentSessionsControl } from '../../agentSessions/agentSessions.js';
import { IChatWidget } from '../../chat.js';

export class ChatViewPane extends ViewPane {

	constructor(
		options: IViewPaneOptions,
		@IKeybindingService keybindingService: IKeybindingService,
		@IContextMenuService contextMenuService: IContextMenuService,
		@IConfigurationService configurationService: IConfigurationService,
		@IContextKeyService contextKeyService: IContextKeyService,
		@IViewDescriptorService viewDescriptorService: IViewDescriptorService,
		@IInstantiationService instantiationService: IInstantiationService,
		@IOpenerService openerService: IOpenerService,
		@IThemeService themeService: IThemeService,
		@IHoverService hoverService: IHoverService,
	) {
		super(options, keybindingService, contextMenuService, configurationService, contextKeyService, viewDescriptorService, instantiationService, openerService, themeService, hoverService);
	}

	get widget(): IChatWidget | undefined {
		return undefined;
	}

	get agentSessionsControl(): IAgentSessionsControl | undefined {
		return undefined;
	}

	getSessionsViewerOrientation(): AgentSessionsViewerOrientation {
		return AgentSessionsViewerOrientation.Stacked;
	}

	updateConfiguredSessionsViewerOrientation(_orientation: 'stacked' | 'sideBySide' | unknown): void {
	}

	beginSessionsListSuppression(): IDisposable {
		return Disposable.None;
	}

	getFocusedSessions(): IAgentSession[] {
		return [];
	}

	async startNewLocalSession(): Promise<IChatModel | undefined> {
		return undefined;
	}

	async loadSession(_sessionResource: URI): Promise<IChatModel | undefined> {
		return undefined;
	}

	focusInput(): void {
		this.focus();
	}

	focusSessions(): boolean {
		return false;
	}

	getLastDimensions(_orientation: AgentSessionsViewerOrientation): { height: number; width: number } | undefined {
		return undefined;
	}

	protected override renderBody(parent: HTMLElement): void {
		super.renderBody(parent);
		parent.textContent = '';
	}
}
