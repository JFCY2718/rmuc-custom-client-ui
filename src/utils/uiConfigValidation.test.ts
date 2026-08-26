import { describe, expect, it } from "vitest";
import {
  isProfileBundleJson,
  normalizeUiConfig,
  normalizeUiProfile,
  parseUiConfigJson,
  parseUiProfileBundleJson,
} from "./uiConfigValidation";
import { defaultUiConfig } from "../state/uiConfig";

describe("normalizeUiConfig", () => {
  it("空对象回落到全部默认值", () => {
    expect(normalizeUiConfig({})).toEqual(defaultUiConfig);
  });

  it("非对象输入回落到默认值", () => {
    expect(normalizeUiConfig(null)).toEqual(defaultUiConfig);
    expect(normalizeUiConfig("nonsense")).toEqual(defaultUiConfig);
    expect(normalizeUiConfig(42)).toEqual(defaultUiConfig);
  });

  it("把越界数值夹到范围内", () => {
    const result = normalizeUiConfig({
      backgroundLevel: 999,
      cardRadius: -10,
      fontScale: 5,
    });

    expect(result.backgroundLevel).toBe(30);
    expect(result.cardRadius).toBe(0);
    expect(result.fontScale).toBe(1.25);
  });

  it("fontScale 下界为 0.8", () => {
    expect(normalizeUiConfig({ fontScale: 0.1 }).fontScale).toBe(0.8);
  });

  it("NaN 与非数字回落到默认值", () => {
    expect(normalizeUiConfig({ fontScale: Number.NaN }).fontScale).toBe(
      defaultUiConfig.fontScale
    );
    expect(
      normalizeUiConfig({ backgroundLevel: "10" as unknown as number })
        .backgroundLevel
    ).toBe(defaultUiConfig.backgroundLevel);
  });

  it("未知 layoutMode 回落到默认视图", () => {
    expect(normalizeUiConfig({ layoutMode: "operator" }).layoutMode).toBe(
      "operator"
    );
    expect(
      normalizeUiConfig({ layoutMode: "not-a-mode" as never }).layoutMode
    ).toBe(defaultUiConfig.layoutMode);
  });

  it("空白 themeColor 回落到默认色", () => {
    expect(normalizeUiConfig({ themeColor: "   " }).themeColor).toBe(
      defaultUiConfig.themeColor
    );
    expect(normalizeUiConfig({ themeColor: "#ff0000" }).themeColor).toBe(
      "#ff0000"
    );
  });

  it("非布尔的开关值回落到默认值", () => {
    expect(
      normalizeUiConfig({ showMiniMap: "yes" as unknown as boolean }).showMiniMap
    ).toBe(defaultUiConfig.showMiniMap);
    expect(normalizeUiConfig({ showMiniMap: false }).showMiniMap).toBe(false);
  });
});

describe("normalizeUiProfile", () => {
  it("缺名字时按序号生成默认名", () => {
    expect(normalizeUiProfile({}, 2).name).toBe("导入方案 3");
  });

  it("保留合法的 id / 名称 / 时间戳", () => {
    const profile = normalizeUiProfile({
      id: "profile-abc",
      name: "决赛配置",
      createdAt: 1700000000000,
      updatedAt: 1700000001000,
      config: { layoutMode: "compact" },
    });

    expect(profile.id).toBe("profile-abc");
    expect(profile.name).toBe("决赛配置");
    expect(profile.createdAt).toBe(1700000000000);
    expect(profile.updatedAt).toBe(1700000001000);
    expect(profile.config.layoutMode).toBe("compact");
  });

  it("缺 id 时生成一个非空 id", () => {
    expect(normalizeUiProfile({}).id).not.toBe("");
  });
});

describe("parseUiConfigJson", () => {
  it("解析并归一化 JSON 文本", () => {
    const config = parseUiConfigJson('{"fontScale": 99, "showTopBar": false}');
    expect(config.fontScale).toBe(1.25);
    expect(config.showTopBar).toBe(false);
  });

  it("非法 JSON 抛错", () => {
    expect(() => parseUiConfigJson("{oops")).toThrow();
  });
});

describe("parseUiProfileBundleJson", () => {
  it("解析方案合集", () => {
    const profiles = parseUiProfileBundleJson(
      '{"profiles":[{"name":"A"},{"name":"B"}]}'
    );
    expect(profiles).toHaveLength(2);
    expect(profiles.map((p) => p.name)).toEqual(["A", "B"]);
  });

  it("缺 profiles 字段时抛出明确错误", () => {
    expect(() => parseUiProfileBundleJson('{"items":[]}')).toThrow(
      "不是有效的方案合集 JSON"
    );
  });

  it("profiles 不是数组时抛错", () => {
    expect(() => parseUiProfileBundleJson('{"profiles":{}}')).toThrow();
  });
});

describe("isProfileBundleJson", () => {
  it("识别合集与非合集", () => {
    expect(isProfileBundleJson('{"profiles":[]}')).toBe(true);
    expect(isProfileBundleJson('{"fontScale":1}')).toBe(false);
  });

  it("非法 JSON 返回 false 而不抛错", () => {
    expect(isProfileBundleJson("{oops")).toBe(false);
  });
});
