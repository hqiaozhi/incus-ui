import { createContext } from 'react';

/** 布局级标题插槽：undefined 表示无布局（就近渲染），null 表示插槽尚未就绪 */
export const PageHeaderSlotContext = createContext<HTMLElement | null | undefined>(undefined);
