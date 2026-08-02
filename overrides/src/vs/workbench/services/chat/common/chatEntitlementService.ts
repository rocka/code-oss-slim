/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { CancellationToken } from '../../../../base/common/cancellation.js';
import { Emitter, Event } from '../../../../base/common/event.js';
import { Disposable } from '../../../../base/common/lifecycle.js';
import { localize } from '../../../../nls.js';
import { IConfigurationService } from '../../../../platform/configuration/common/configuration.js';
import { IContextKeyService, RawContextKey } from '../../../../platform/contextkey/common/contextkey.js';
import { InstantiationType, registerSingleton } from '../../../../platform/instantiation/common/extensions.js';
import { createDecorator, IInstantiationService } from '../../../../platform/instantiation/common/instantiation.js';
import { ILogService } from '../../../../platform/log/common/log.js';
import { IProductService } from '../../../../platform/product/common/productService.js';
import { IStorageService } from '../../../../platform/storage/common/storage.js';
import { ITelemetryService } from '../../../../platform/telemetry/common/telemetry.js';
import { IObservable, observableValue } from '../../../../base/common/observable.js';
import { IEntitlementsData } from '../../../../base/common/defaultAccount.js';
import { Lazy } from '../../../../base/common/lazy.js';
import { IWorkbenchEnvironmentService } from '../../environment/common/environmentService.js';

export namespace ChatEntitlementContextKeys {
	export const Setup = {
		hidden: new RawContextKey<boolean>('chatSetupHidden', false, true),
		installed: new RawContextKey<boolean>('chatSetupInstalled', false, true),
		disabled: new RawContextKey<boolean>('chatSetupDisabled', false, true),
		disabledInWorkspace: new RawContextKey<boolean>('chatSetupDisabledInWorkspace', false, true),
		untrusted: new RawContextKey<boolean>('chatSetupUntrusted', false, true),
		later: new RawContextKey<boolean>('chatSetupLater', false, true),
		registered: new RawContextKey<boolean>('chatSetupRegistered', false, true),
		completed: new RawContextKey<boolean>('chatSetupCompleted', false, true)
	};

	export const Entitlement = {
		signedOut: new RawContextKey<boolean>('chatEntitlementSignedOut', false, true),
		canSignUp: new RawContextKey<boolean>('chatPlanCanSignUp', false, true),
		planFree: new RawContextKey<boolean>('chatPlanFree', false, true),
		planPro: new RawContextKey<boolean>('chatPlanPro', false, true),
		planEdu: new RawContextKey<boolean>('chatPlanEdu', false, true),
		planProPlus: new RawContextKey<boolean>('chatPlanProPlus', false, true),
		planMax: new RawContextKey<boolean>('chatPlanMax', false, true),
		planBusiness: new RawContextKey<boolean>('chatPlanBusiness', false, true),
		planEnterprise: new RawContextKey<boolean>('chatPlanEnterprise', false, true),
		organisations: new RawContextKey<string[]>('chatEntitlementOrganisations', undefined, true),
		internal: new RawContextKey<boolean>('chatEntitlementInternal', false, true),
		sku: new RawContextKey<string>('chatEntitlementSku', undefined, true),
	};

	export const chatQuotaExceeded = new RawContextKey<boolean>('chatQuotaExceeded', false, true);
	export const completionsQuotaExceeded = new RawContextKey<boolean>('completionsQuotaExceeded', false, true);
	export const chatAnonymous = new RawContextKey<boolean>('chatAnonymous', false, true);
	export const clientByokEnabled = new RawContextKey<boolean>('github.copilot.clientByokEnabled', false, true);
	export const hasByokModels = new RawContextKey<boolean>('github.copilot.hasByokModels', false, true);
}

export const IChatEntitlementService = createDecorator<IChatEntitlementService>('chatEntitlementService');

export enum ChatEntitlement {
	Unknown = 1,
	Unresolved = 2,
	Available = 3,
	Unavailable = 4,
	Free = 5,
	Pro = 6,
	ProPlus = 7,
	Business = 8,
	Enterprise = 9,
	EDU = 10,
	Max = 11,
}

export interface IChatSentiment {
	completed?: boolean;
	installed?: boolean;
	hidden?: boolean;
	disabled?: boolean;
	disabledInWorkspace?: boolean;
	untrusted?: boolean;
	later?: boolean;
	registered?: boolean;
}

export interface IChatSetupRequirement {
	readonly completed: boolean;
	readonly disabled: boolean;
	readonly untrusted: boolean;
	readonly entitlement: ChatEntitlement;
	readonly anonymous: boolean;
	readonly hasByokModels: boolean;
}

export function chatRequiresSetup(_context: IChatSetupRequirement): boolean {
	return false;
}

export interface IQuotaSnapshot {
	readonly percentRemaining?: number;
	readonly unlimited?: boolean;
	readonly hasQuota?: boolean;
	readonly resetAt?: number;
	readonly usageBasedBilling?: boolean;
	readonly entitlement?: number;
	readonly quotaRemaining?: number;
	readonly creditsUsed?: number;
	readonly overageCount?: number;
	readonly overagePermitted?: boolean;
	readonly overageEntitlement?: number;
	readonly resetDate?: string;
	readonly resetDateHasTime?: boolean;
}

export interface IRateLimitSnapshot {
	readonly percentRemaining?: number;
	readonly unlimited?: boolean;
	readonly isDaily?: boolean;
	readonly resetDate?: string;
	readonly resetDateHasTime?: boolean;
}

export interface IQuotas {
	readonly resetDate?: string;
	readonly resetDateHasTime?: boolean;
	readonly usageBasedBilling?: boolean;
	readonly canUpgradePlan?: boolean;
	readonly overageEligible?: boolean;
	readonly chat?: IQuotaSnapshot;
	readonly completions?: IQuotaSnapshot;
	readonly premiumChat?: IQuotaSnapshot;
	readonly additionalUsageEnabled?: boolean;
	readonly additionalUsageCount?: number;
	readonly additionalUsageEntitlement?: number;
	readonly sessionRateLimit?: IRateLimitSnapshot;
	readonly weeklyRateLimit?: IRateLimitSnapshot;
}

export interface IChatEntitlementService {
	_serviceBrand: undefined;
	readonly onDidChangeEntitlement: Event<void>;
	readonly entitlement: ChatEntitlement;
	readonly entitlementObs: IObservable<ChatEntitlement>;
	readonly clientByokEnabled: boolean;
	readonly hasByokModels: boolean;
	readonly organisations: string[] | undefined;
	readonly isInternal: boolean;
	readonly sku: string | undefined;
	readonly copilotTrackingId: string | undefined;
	readonly onDidChangeQuotaExceeded: Event<void>;
	readonly onDidChangeQuotaRemaining: Event<void>;
	readonly onDidChangeUsageBasedBilling: Event<void>;
	readonly quotas: IQuotas;
	readonly onDidChangeSentiment: Event<void>;
	readonly sentiment: IChatSentiment;
	readonly sentimentObs: IObservable<IChatSentiment>;
	readonly onDidChangeAnonymous: Event<void>;
	readonly anonymous: boolean;
	readonly anonymousObs: IObservable<boolean>;
	acceptQuotas(quotas: IQuotas): void;
	clearQuotas(): void;
	markAnonymousRateLimited(): void;
	markSetupCompleted(): void;
	setForceHidden(hidden: boolean): void;
	update(token: CancellationToken): Promise<void>;
}

export function isProUser(chatEntitlement: ChatEntitlement): boolean {
	return chatEntitlement === ChatEntitlement.EDU ||
		chatEntitlement === ChatEntitlement.Pro ||
		chatEntitlement === ChatEntitlement.ProPlus ||
		chatEntitlement === ChatEntitlement.Max ||
		chatEntitlement === ChatEntitlement.Business ||
		chatEntitlement === ChatEntitlement.Enterprise;
}

export function getChatPlanName(chatEntitlement: ChatEntitlement): string {
	switch (chatEntitlement) {
		case ChatEntitlement.EDU:
			return localize('plan.eduName', 'Copilot Student');
		case ChatEntitlement.Pro:
			return localize('plan.proName', 'Copilot Pro');
		case ChatEntitlement.ProPlus:
			return localize('plan.proPlusName', 'Copilot Pro+');
		case ChatEntitlement.Max:
			return localize('plan.maxName', 'Copilot Max');
		case ChatEntitlement.Business:
			return localize('plan.businessName', 'Copilot Business');
		case ChatEntitlement.Enterprise:
			return localize('plan.enterpriseName', 'Copilot Enterprise');
		default:
			return localize('plan.freeName', 'Copilot Free');
	}
}

export function parseQuotas(_entitlementsData: IEntitlementsData): IQuotas {
	return {};
}

export interface IChatEntitlementContextState extends IChatSentiment {
	readonly entitlement: ChatEntitlement;
	readonly sku: string | undefined;
	readonly organisations: string[] | undefined;
	readonly copilotTrackingId: string | undefined;
}

export class ChatEntitlementContext extends Disposable {
	readonly state: IChatEntitlementContextState = {
		entitlement: ChatEntitlement.Unresolved,
		sku: undefined,
		organisations: undefined,
		copilotTrackingId: undefined,
		hidden: true,
		disabled: true,
		completed: true,
	};

	readonly onDidChange: Event<void> = Event.None;
}

export class ChatEntitlementService extends Disposable implements IChatEntitlementService {
	declare _serviceBrand: undefined;

	readonly context: Lazy<ChatEntitlementContext> | undefined = undefined;

	private readonly _onDidChangeQuotaRemaining = this._register(new Emitter<void>());
	readonly onDidChangeQuotaRemaining = this._onDidChangeQuotaRemaining.event;
	readonly onDidChangeEntitlement: Event<void> = Event.None;
	readonly entitlementObs = observableValue<ChatEntitlement>(this, ChatEntitlement.Unresolved);
	readonly onDidChangeQuotaExceeded: Event<void> = Event.None;
	readonly onDidChangeUsageBasedBilling: Event<void> = Event.None;
	readonly onDidChangeSentiment: Event<void> = Event.None;
	readonly sentimentObs = observableValue<IChatSentiment>(this, this.sentiment);
	readonly onDidChangeAnonymous: Event<void> = Event.None;
	readonly anonymousObs = observableValue<boolean>(this, false);

	private _quotas: IQuotas = {};

	constructor(
		@IInstantiationService _instantiationService: IInstantiationService,
		@IProductService _productService: IProductService,
		@IWorkbenchEnvironmentService _environmentService: IWorkbenchEnvironmentService,
		@IContextKeyService contextKeyService: IContextKeyService,
		@IConfigurationService _configurationService: IConfigurationService,
		@ITelemetryService _telemetryService: ITelemetryService,
		@ILogService _logService: ILogService,
		@IStorageService _storageService: IStorageService,
	) {
		super();
		ChatEntitlementContextKeys.Setup.hidden.bindTo(contextKeyService).set(true);
		ChatEntitlementContextKeys.chatQuotaExceeded.bindTo(contextKeyService).set(false);
		ChatEntitlementContextKeys.completionsQuotaExceeded.bindTo(contextKeyService).set(false);
		ChatEntitlementContextKeys.chatAnonymous.bindTo(contextKeyService).set(false);
		ChatEntitlementContextKeys.clientByokEnabled.bindTo(contextKeyService).set(false);
		ChatEntitlementContextKeys.hasByokModels.bindTo(contextKeyService).set(false);
	}

	get entitlement(): ChatEntitlement { return ChatEntitlement.Unresolved; }
	get clientByokEnabled(): boolean { return false; }
	get hasByokModels(): boolean { return false; }
	get organisations(): string[] | undefined { return undefined; }
	get isInternal(): boolean { return false; }
	get sku(): string | undefined { return undefined; }
	get copilotTrackingId(): string | undefined { return undefined; }
	get quotas(): IQuotas { return this._quotas; }
	get sentiment(): IChatSentiment { return { hidden: true, disabled: true, completed: true }; }
	get anonymous(): boolean { return false; }

	acceptQuotas(quotas: IQuotas): void {
		this._quotas = quotas;
		this._onDidChangeQuotaRemaining.fire();
	}

	clearQuotas(): void {
		this.acceptQuotas({});
	}

	markAnonymousRateLimited(): void {
	}

	markSetupCompleted(): void {
	}

	setForceHidden(_hidden: boolean): void {
	}

	async update(_token: CancellationToken): Promise<void> {
	}
}

registerSingleton(IChatEntitlementService, ChatEntitlementService, InstantiationType.Eager);
