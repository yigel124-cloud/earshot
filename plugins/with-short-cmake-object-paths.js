// Windows builds fail when CMake's object paths pass MAX_PATH (260 characters): the
// gesture-handler codegen objects nest the whole absolute source path under the build
// directory. CMake only shortens object names when CMAKE_OBJECT_PATH_MAX says so, and the
// Android toolchain leaves it unset, so set it for the app module to CMake's own Windows default. Harmless elsewhere.
const { withAppBuildGradle } = require('expo/config-plugins')

const MARKER = '-DCMAKE_OBJECT_PATH_MAX'

module.exports = function withShortCmakeObjectPaths(config) {
  return withAppBuildGradle(config, (config) => {
    const gradle = config.modResults.contents
    if (!gradle.includes(MARKER)) {
      config.modResults.contents = gradle.replace(
        /defaultConfig\s*\{/,
        `defaultConfig {
        externalNativeBuild {
            cmake {
                arguments "${MARKER}=250"
            }
        }`,
      )
    }
    return config
  })
}
