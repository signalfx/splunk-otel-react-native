/*
 * Copyright 2026 Splunk Inc.
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

import type { ExportedConfig } from '@expo/config-plugins';
import withSplunkOtel, { type SplunkOtelPluginProps } from '../../plugin/src';

const projectGradle = `buildscript {
  repositories {
    google()
    mavenCentral()
  }
  dependencies {
    classpath('com.android.tools.build:gradle')
  }
}

allprojects {
  repositories {
    google()
    mavenCentral()
  }
}
`;
const appGradle = `apply plugin: 'com.android.application'
apply plugin: 'com.facebook.react'

android {
    namespace 'com.example'
}
`;
const classpath = 'com.splunk:rum-okhttp3-auto-plugin';
const applyPlugin = 'apply plugin: "com.splunk.rum-okhttp3-auto-plugin"';
const optIn = { androidOkHttpInstrumentation: true };

async function runGradleMod(
  mod: 'appBuildGradle' | 'projectBuildGradle',
  contents: string,
  props?: SplunkOtelPluginProps
) {
  const app = { name: 'Example', slug: 'example' };
  const config: ExportedConfig = withSplunkOtel(app, props);
  const transform = config.mods?.android?.[mod];
  if (!transform) return contents;
  const result = await transform({
    ...config,
    modRawConfig: app,
    modRequest: {
      projectRoot: '/example',
      platformProjectRoot: '/example/android',
      modName: mod,
      platform: 'android',
      introspect: false,
    },
    modResults: { contents, language: 'groovy', path: 'build.gradle' },
  });
  return result.modResults.contents;
}

it.each([undefined, { androidOkHttpInstrumentation: false }])(
  'keeps OkHttp Gradle instrumentation off by default (%j)',
  async (props) => {
    const project = await runGradleMod(
      'projectBuildGradle',
      projectGradle,
      props
    );
    expect(project).toContain('splunk-rum-android-releases');
    expect(project).not.toContain(classpath);
    expect(await runGradleMod('appBuildGradle', appGradle, props)).toBe(
      appGradle
    );
  }
);

it('adds the matched Android Gradle plugin once after opting in', async () => {
  const project = await runGradleMod(
    'projectBuildGradle',
    projectGradle,
    optIn
  );
  const [buildscript, allProjects] = project.split('allprojects');
  expect(buildscript).toContain(
    `classpath("${classpath}:$splunkOkHttpVersion")`
  );
  expect(buildscript).toContain("rootProject.ext.get('splunkSdkVersion')");
  expect(buildscript).toContain(
    "project.findProperty('SplunkOtelReactNative_splunkSdkVersion')"
  );
  expect(buildscript).toMatch(/: '[\d.]+(?:[-+][\w.-]+)?'/);
  expect(allProjects).not.toContain(classpath);
  expect(await runGradleMod('projectBuildGradle', project, optIn)).toBe(
    project
  );

  const app = await runGradleMod('appBuildGradle', appGradle, optIn);
  expect(app).toContain(appGradle);
  expect(app).toContain(applyPlugin);
  expect(await runGradleMod('appBuildGradle', app, optIn)).toBe(app);
});

it('configures a custom repository for both the buildscript and runtime dependencies', async () => {
  const url = 'https://example.com/splunk-maven';
  const props = { ...optIn, androidMavenRepository: url };
  const project = await runGradleMod(
    'projectBuildGradle',
    projectGradle,
    props
  );
  const [buildscript, allProjects] = project.split('allprojects');
  expect(buildscript).toContain(`maven { url "${url}" }`);
  expect(project.indexOf(url)).toBeLessThan(project.indexOf('mavenCentral()'));
  expect(allProjects).toContain(`maven { url "${url}" }`);
  expect(await runGradleMod('projectBuildGradle', project, props)).toBe(
    project
  );
});

it('preserves a manually applied plugin and its classpath version', async () => {
  const project = projectGradle.replace(
    "    classpath('com.android.tools.build:gradle')",
    `    classpath '${classpath}:2.5.0'`
  );
  const app = `${appGradle}\napply plugin: 'com.splunk.rum-okhttp3-auto-plugin'\n`;
  const updated = await runGradleMod('projectBuildGradle', project, optIn);
  expect(updated.match(/rum-okhttp3-auto-plugin/g)).toHaveLength(1);
  expect(updated).toContain(`${classpath}:2.5.0`);
  expect(await runGradleMod('appBuildGradle', app, optIn)).toBe(app);
});

it('ignores commented declarations in generated Gradle files', async () => {
  const project = projectGradle.replace(
    '  dependencies {',
    `  /* }\n     classpath('${classpath}:2.5.0')\n  */\n  dependencies {`
  );
  const updated = await runGradleMod('projectBuildGradle', project, optIn);
  expect(updated).toContain(`classpath("${classpath}:$splunkOkHttpVersion")`);
  expect(
    await runGradleMod(
      'appBuildGradle',
      `${appGradle}// ${applyPlugin}\n`,
      optIn
    )
  ).toContain(`\n${applyPlugin}\n`);
});
