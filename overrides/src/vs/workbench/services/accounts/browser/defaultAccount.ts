/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { ICopilotTokenInfo, IDefaultAccount, IDefaultAccountAuthenticationProvider, IPolicyData } from '../../../../base/common/defaultAccount.js';
import { Event } from '../../../../base/common/event.js';
import { Disposable } from '../../../../base/common/lifecycle.js';
import { localize2 } from '../../../../nls.js';
import { Action2, registerAction2 } from '../../../../platform/actions/common/actions.js';
import { IDefaultAccountProvider, IDefaultAccountService, ManagedSettingsFetchStatus } from '../../../../platform/defaultAccount/common/defaultAccount.js';

export const DEFAULT_ACCOUNT_SIGN_IN_COMMAND = 'workbench.actions.accounts.signIn';

export const enum DefaultAccountStatus {
	Uninitialized = 'uninitialized',
	Unavailable = 'unavailable',
	Available = 'available',
}

export class DefaultAccountService extends Disposable implements IDefaultAccountService {

	declare _serviceBrand: undefined;

	readonly onDidChangeDefaultAccount: Event<IDefaultAccount | null> = Event.None;
	readonly onDidChangePolicyData: Event<IPolicyData | null> = Event.None;
	readonly onDidChangeCopilotTokenInfo: Event<ICopilotTokenInfo | null> = Event.None;

	readonly policyData: IPolicyData | null = null;
	readonly currentDefaultAccount: IDefaultAccount | null = null;
	readonly copilotTokenInfo: ICopilotTokenInfo | null = null;

	readonly managedSettingsFetchStatus: ManagedSettingsFetchStatus = null;
	readonly managedSettingsFetchedAt: number | null = null;
	readonly managedSettingsRawResponse: unknown = null;

	constructor(..._args: unknown[]) {
		super();
	}

	async getDefaultAccount(): Promise<IDefaultAccount | null> {
		return null;
	}

	getDefaultAccountAuthenticationProvider(): IDefaultAccountAuthenticationProvider {
		return { id: 'github', name: 'GitHub', enterprise: false };
	}

	setDefaultAccountProvider(_provider: IDefaultAccountProvider): void {
	}

	async refresh(_options?: { forceRefresh?: boolean }): Promise<IDefaultAccount | null> {
		return null;
	}

	async signIn(_options?: { additionalScopes?: readonly string[];[key: string]: unknown }): Promise<IDefaultAccount | null> {
		return null;
	}

	async signOut(): Promise<void> {
	}

	resolveGitHubUrl(path: string): string {
		return `https://github.com/${path}`;
	}
}

registerAction2(class extends Action2 {
	constructor() {
		super({
			id: DEFAULT_ACCOUNT_SIGN_IN_COMMAND,
			title: localize2('signIn', 'Sign In'),
		});
	}

	async run(): Promise<void> {
	}
});
