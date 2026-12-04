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

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  withAppBuildGradle,
  withProjectBuildGradle,
  type ConfigPlugin,
} from '@expo/config-plugins';
import type { SplunkOtelPluginProps } from './index';

const PLUGIN_ID = 'com.splunk.rum-okhttp3-auto-plugin';
const PLUGIN_ARTIFACT = 'com.splunk:rum-okhttp3-auto-plugin';
const GRADLE_STRINGS = /"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/g;

export const withSplunkOkHttp: ConfigPlugin<SplunkOtelPluginProps> = (
  config,
  { androidMavenRepository }
) => {
  config = withProjectBuildGradle(config, (modConfig) => {
    const gradle = modConfig.modResults;
    if (gradle.language !== 'groovy') {
      throw new Error(
        'Splunk OkHttp instrumentation requires a Groovy project build.gradle'
      );
    }
    gradle.contents = addOkHttpClasspath(
      gradle.contents,
      androidMavenRepository
    );
    return modConfig;
  });

  return withAppBuildGradle(config, (modConfig) => {
    const gradle = modConfig.modResults;
    if (gradle.language !== 'groovy') {
      throw new Error(
        'Splunk OkHttp instrumentation requires a Groovy app build.gradle'
      );
    }
    const source = maskComments(gradle.contents);
    if (
      !/\b(?:apply\s+plugin\s*:|id\s*\(?)\s*['"]com\.splunk\.rum-okhttp3-auto-plugin['"]/.test(
        source
      )
    ) {
      gradle.contents = `${gradle.contents}${gradle.contents.endsWith('\n') ? '' : '\n'}\napply plugin: "${PLUGIN_ID}"\n`;
    }
    return modConfig;
  });
};

function addOkHttpClasspath(contents: string, mavenUrl?: string): string {
  const source = maskComments(contents);
  const code = source.replace(GRADLE_STRINGS, (value) =>
    ' '.repeat(value.length)
  );
  const start = /^[ \t]*buildscript\s*\{/m.exec(code);
  const end = start
    ? findClosingBrace(code, start.index + start[0].length)
    : null;
  if (!start || end === null) {
    throw new Error(
      'Splunk OkHttp instrumentation could not find the project buildscript block'
    );
  }
  const bodyStart = start.index + start[0].length;
  const buildscript = source.slice(bodyStart, end);
  if (
    /\bclasspath\s*\(?\s*['"]com\.splunk:rum-okhttp3-auto-plugin(?=[:'"$])/.test(
      buildscript
    )
  ) {
    return contents;
  }

  const repository = mavenUrl
    ? `maven { url ${JSON.stringify(mavenUrl).replace(/\$/g, '\\$')} }`
    : 'mavenCentral()';
  const hasRepository = mavenUrl
    ? buildscript.includes(mavenUrl)
    : /\bmavenCentral\s*\(/.test(buildscript);
  const repositoryBlock = hasRepository
    ? ''
    : `\n    repositories {\n        ${repository}\n    }\n`;
  const version = bundledSplunkSdkVersion();
  const block = `
    dependencies {
        def defaultSplunkSdkVersion = project.findProperty('SplunkOtelReactNative_splunkSdkVersion') ?: '${version}'
        def splunkOkHttpVersion = rootProject.ext.has('splunkSdkVersion') ? rootProject.ext.get('splunkSdkVersion') : defaultSplunkSdkVersion
        classpath("${PLUGIN_ARTIFACT}:$splunkOkHttpVersion")
    }
`;
  return (
    contents.slice(0, bodyStart) +
    repositoryBlock +
    contents.slice(bodyStart, end) +
    block +
    contents.slice(end)
  );
}

function bundledSplunkSdkVersion(): string {
  const properties = readFileSync(
    join(__dirname, '../../android/gradle.properties'),
    'utf8'
  );
  const version =
    /^SplunkOtelReactNative_splunkSdkVersion\s*=\s*([\w.+-]+)[ \t]*\r?$/m.exec(
      properties
    )?.[1];
  if (!version) {
    throw new Error(
      'Could not read the bundled Splunk Android SDK version from android/gradle.properties'
    );
  }
  return version;
}

function maskComments(contents: string): string {
  // Retain offsets for edits and preserve quoted URLs that contain //.
  return contents.replace(
    /"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\/\/[^\r\n]*|\/\*[\s\S]*?\*\//g,
    (value) => (value.startsWith('/') ? value.replace(/[^\r\n]/g, ' ') : value)
  );
}

function findClosingBrace(source: string, bodyStart: number): number | null {
  let depth = 1;
  for (let index = bodyStart; index < source.length; index++) {
    if (source[index] === '{') depth++;
    if (source[index] === '}' && --depth === 0) return index;
  }
  return null;
}
