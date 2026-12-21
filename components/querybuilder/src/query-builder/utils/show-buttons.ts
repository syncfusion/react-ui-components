import { DEFAULT_SHOW_BUTTONS } from '../constants';
import { ShowButton } from '../types';

export const hasAnyButton: (buttons: ShowButton) => boolean = (buttons: ShowButton): boolean => (
    buttons.cloneGroup === true
    || buttons.cloneRule === true
    || buttons.ruleDelete === true
    || buttons.groupInsert === true
    || buttons.groupDelete === true
    || buttons.lockGroup === true
);

export const hasAnyRuleButton: (buttons: ShowButton) => boolean = (buttons: ShowButton): boolean => (
    buttons.cloneRule === true || buttons.ruleDelete === true || buttons.lockRule === true
);

export const resolveShowButtons: (overrides?: Partial<ShowButton>) => ShowButton = (
    overrides?: Partial<ShowButton>
): ShowButton => {
    if (!overrides) {
        return DEFAULT_SHOW_BUTTONS;
    }
    return {
        cloneGroup: overrides.cloneGroup ?? DEFAULT_SHOW_BUTTONS.cloneGroup,
        cloneRule: overrides.cloneRule ?? DEFAULT_SHOW_BUTTONS.cloneRule,
        ruleDelete: overrides.ruleDelete ?? DEFAULT_SHOW_BUTTONS.ruleDelete,
        groupInsert: overrides.groupInsert ?? DEFAULT_SHOW_BUTTONS.groupInsert,
        groupDelete: overrides.groupDelete ?? DEFAULT_SHOW_BUTTONS.groupDelete,
        lockGroup: overrides.lockGroup ?? DEFAULT_SHOW_BUTTONS.lockGroup,
        lockRule: overrides.lockRule ?? DEFAULT_SHOW_BUTTONS.lockRule
    };
};
