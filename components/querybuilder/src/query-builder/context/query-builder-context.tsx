import { createContext, useContext, Context } from 'react';
import { IQueryBuilderContext } from '../internal-types';

export const QueryBuilderContext: Context<IQueryBuilderContext | undefined> = (
    createContext<IQueryBuilderContext | undefined>(undefined)
);

const ValidationContext: Context<ReadonlySet<string> | null> = createContext<ReadonlySet<string> | null>(null);

export const useQueryBuilderContext: () => IQueryBuilderContext | undefined = (): IQueryBuilderContext | undefined => {
    return useContext(QueryBuilderContext);
};

export const useValidationRuleIds: () => ReadonlySet<string> | null = (): ReadonlySet<string> | null => {
    return useContext(ValidationContext);
};

export const ValidationProvider: typeof ValidationContext.Provider = ValidationContext.Provider;
