param([string]$Platform='android-36')
$ErrorActionPreference='Stop'
if (!$env:ANDROID_KEYSTORE_BASE64 -or !$env:ANDROID_KEYSTORE_PASSWORD) {
    throw 'Both Android signing secrets are required. Refusing to publish with a test key.'
}
if (!$env:RUNNER_TEMP -or !$env:GITHUB_RUN_NUMBER -or !$env:GITHUB_RUN_ATTEMPT) {
    throw 'Missing release runner metadata'
}
# Reserve two decimal digits for reruns of each songbook release.
$attempt=[int]$env:GITHUB_RUN_ATTEMPT
if ($attempt -lt 1 -or $attempt -gt 99) {throw 'Start a new release run'}
$code=100 * [int]$env:GITHUB_RUN_NUMBER + $attempt
$key=Join-Path $env:RUNNER_TEMP ("songbook-"+[guid]::NewGuid()+".p12")
try {
    [IO.File]::WriteAllBytes($key,[Convert]::FromBase64String($env:ANDROID_KEYSTORE_BASE64))
    $env:ANDROID_KEYSTORE_BASE64=$null
    & "$PSScriptRoot/build.ps1" -Platform $Platform -KeyStore $key -VersionCode $code
} finally {
    $env:ANDROID_KEYSTORE_PASSWORD=$null
    if (Test-Path -LiteralPath $key) { Remove-Item -LiteralPath $key }
}
$apk=Join-Path $PSScriptRoot 'build/Zpevnik-KK.apk'
$cert='2c7702bfac142c33418edad180aaff5bc80a9428baafa64a707059248c09f24b'
$tool=Join-Path $env:ANDROID_HOME 'build-tools/36.0.0/lib/apksigner.jar'
$verified=& "$env:JAVA_HOME/bin/java" -jar $tool verify --print-certs $apk
if ($LASTEXITCODE -ne 0 -or $verified -notcontains "Signer #1 certificate SHA-256 digest: $cert") {
    throw 'The signing certificate does not match the first published Android release'
}
$zip=[IO.Compression.ZipFile]::OpenRead($apk)
try {
    $entry=$zip.GetEntry('assets/index.html')
    $stream=$entry.Open()
    try { $embedded=(Get-FileHash -InputStream $stream -Algorithm SHA256).Hash }
    finally { $stream.Dispose() }
    . "$PSScriptRoot/reader.ps1"
    $html=Get-AndroidReaderHtml "$PSScriptRoot/../index.html" -VersionCode $code
    $expected=[IO.MemoryStream]::new([Text.Encoding]::UTF8.GetBytes($html))
    try { $hash=(Get-FileHash -InputStream $expected -Algorithm SHA256).Hash }
    finally { $expected.Dispose() }
    if ($embedded -ne $hash -or $html.Contains('id="file-preview"')) {
        throw 'Packaged songbook differs from the Android reader for this release'
    }
} finally { $zip.Dispose() }
Copy-Item -LiteralPath $apk -Destination "$PSScriptRoot/../zpevnik-kk.apk" -Force
