cmake_minimum_required(VERSION 3.22.1)
project(localllm LANGUAGES C CXX)

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
# llama.cpp is unusably slow unoptimised, even in a "debug" APK
if (NOT CMAKE_BUILD_TYPE OR CMAKE_BUILD_TYPE STREQUAL "Debug")
    set(CMAKE_BUILD_TYPE Release CACHE STRING "" FORCE)
endif()

if (NOT EXISTS "${CMAKE_CURRENT_SOURCE_DIR}/llama.cpp/CMakeLists.txt")
    message(FATAL_ERROR "llama.cpp source is missing. Run:  node mobile/fetch-llama.cjs")
endif()

# only the inference library: no tools, examples, tests, server, curl/openssl
set(BUILD_SHARED_LIBS OFF CACHE BOOL "" FORCE)
set(LLAMA_BUILD_COMMON   OFF CACHE BOOL "" FORCE)
set(LLAMA_BUILD_TESTS    OFF CACHE BOOL "" FORCE)
set(LLAMA_BUILD_TOOLS    OFF CACHE BOOL "" FORCE)
set(LLAMA_BUILD_EXAMPLES OFF CACHE BOOL "" FORCE)
set(LLAMA_BUILD_SERVER   OFF CACHE BOOL "" FORCE)
set(LLAMA_BUILD_APP      OFF CACHE BOOL "" FORCE)
set(LLAMA_BUILD_MTMD     OFF CACHE BOOL "" FORCE)
set(LLAMA_OPENSSL        OFF CACHE BOOL "" FORCE)
set(LLAMA_ALL_WARNINGS   OFF CACHE BOOL "" FORCE)
set(GGML_OPENMP          OFF CACHE BOOL "" FORCE)
set(GGML_NATIVE          OFF CACHE BOOL "" FORCE)
set(GGML_LLAMAFILE       OFF CACHE BOOL "" FORCE)
if (ANDROID_ABI STREQUAL "x86_64")
    # x86_64 is only the emulator / Chromebooks (phones are arm64-v8a). Emulators on current PCs expose AVX2, which is
    # ~10x faster than the SSE baseline; a very old x86_64 device without AVX2 would not run this build's engine.
    foreach (opt AVX AVX2 FMA F16C BMI2)
        set(GGML_${opt} ON CACHE BOOL "" FORCE)
    endforeach()
    set(GGML_AVX512 OFF CACHE BOOL "" FORCE)
endif()

add_subdirectory(llama.cpp llama_build)

add_library(localllm SHARED llm_jni.cpp)
target_include_directories(localllm PRIVATE llama.cpp/include llama.cpp/ggml/include)
target_compile_options(localllm PRIVATE -Wno-deprecated-declarations)
target_link_libraries(localllm PRIVATE llama ggml android log)
target_link_options(localllm PRIVATE -Wl,--strip-all)
