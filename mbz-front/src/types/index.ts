/**
 * 前端类型统一出口（组长维护，对齐 02 文档 §7 / §8）。
 * 页面与 store 一律从 "@/types" 引入，禁止各自定义同名字段。
 */

export * from "./common";
export * from "./enums";
export * from "./chat";
export * from "./sales";
export * from "./teaching";
export * from "./practice";
export * from "./analytics";
export * from "./portal";
export * from "./navigation";
export * from "./course";
