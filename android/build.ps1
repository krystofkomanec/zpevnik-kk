param(
  [string]$Sdk = $env:ANDROID_HOME,
  [string]$Html = (Join-Path $PSScriptRoot "../index.html"),
  [string]$BuildTools = '36.0.0',
  [string]$Platform = 'android-37.0',
  [string]$KeyStore = (Join-Path $PSScriptRoot '.local/songbook.p12'),
  [string]$Alias = 'songbook',
  [ValidateRange(0,2100000000)][int]$VersionCode = 0
)
$ErrorActionPreference='Stop'
function Invoke-Checked([string]$FileName, [string[]]$Arguments){
  & $FileName @Arguments
  if ($LASTEXITCODE -ne 0) {throw "$FileName failed with $LASTEXITCODE"}
}
if (!$Sdk -or !$env:JAVA_HOME) { throw 'Set JAVA_HOME and ANDROID_HOME first.' }
$bt=Join-Path $Sdk "build-tools/$BuildTools"
$jar=Join-Path $Sdk "platforms/$Platform/android.jar"
if (!(Test-Path -LiteralPath $jar)) {throw "Missing $jar. Set -Platform to the installed platform folder."}
$java=Join-Path $env:JAVA_HOME 'bin'
$exe = if ($IsWindows) { '.exe' } else { '' }
$separator = [IO.Path]::PathSeparator
$src=Join-Path $PSScriptRoot 'app/src/main'
$build=Join-Path $PSScriptRoot "build/$(Get-Date -Format yyyyMMddHHmmssfff)"
$dex=Join-Path $build 'dex'
$classes=Join-Path $build 'classes'
New-Item -ItemType Directory -Force -Path $dex,$classes | Out-Null
if (!(Test-Path -LiteralPath $Html -PathType Leaf)) { throw "Missing standalone songbook at $Html" }
$assets = Join-Path $build "assets"
New-Item -ItemType Directory -Path $assets | Out-Null
. "$PSScriptRoot/reader.ps1"
[IO.File]::WriteAllText("$assets/index.html",(Get-AndroidReaderHtml $Html -VersionCode $VersionCode),[Text.UTF8Encoding]::new($false))
Copy-Item -LiteralPath "$src/platform.js" -Destination $assets

$manifest=Join-Path $src 'AndroidManifest.xml'
if ($VersionCode -gt 0) {
    [xml]$xml=Get-Content -Raw -LiteralPath $manifest
    $ns='http://schemas.android.com/apk/res/android'
    if ($VersionCode -le [int]$xml.manifest.GetAttribute('versionCode',$ns)) {throw 'Use a higher version code'}
    $null=$xml.manifest.SetAttribute('versionCode',$ns,[string]$VersionCode)
    $name=$xml.manifest.GetAttribute('versionName',$ns)
    $null=$xml.manifest.SetAttribute('versionName',$ns,"$name.$VersionCode")
    $manifest=Join-Path $build 'AndroidManifest.xml'
    $xml.Save($manifest)
}
$apk=Join-Path $PSScriptRoot 'build/Zpevnik-KK.apk'
Invoke-Checked "$bt/aapt2$exe" @('compile','--dir',"$src/res",'-o',"$build/res.zip")
Invoke-Checked "$bt/aapt2$exe" @('link','-o',"$build/raw.apk",'-I',$jar,'--manifest',$manifest,'-A',$assets,"$build/res.zip")
$files=@((Get-ChildItem "$src/java" -Recurse -Filter *.java).FullName)
Invoke-Checked "$java/javac$exe" (@('-encoding','UTF-8','-source','8','-target','8','-Xlint:-options','-bootclasspath',"${jar}${separator}$bt/core-lambda-stubs.jar",'-d',$classes)+$files)
Invoke-Checked "$java/jar$exe" @('cf',"$build/classes.jar",'-C',$classes,'.')
Invoke-Checked "$java/java$exe" @('-cp',"$bt/lib/d8.jar",'com.android.tools.r8.D8','--min-api','24','--lib',$jar,'--output',$dex,"$build/classes.jar")
Invoke-Checked "$java/jar$exe" @('uf',"$build/raw.apk",'-C',$dex,'classes.dex')
Invoke-Checked "$bt/zipalign$exe" @('-f','4',"$build/raw.apk","$build/aligned.apk")
$local = Join-Path $PSScriptRoot '.local'
$localKey = [IO.Path]::GetFullPath($KeyStore) -eq [IO.Path]::GetFullPath((Join-Path $local 'songbook.p12'))
if($localKey) {
    New-Item -ItemType Directory -Force -Path $local | Out-Null
    $pw=Join-Path $local 'local.pass'
    if(!(Test-Path -LiteralPath $KeyStore)){
        $random=New-Object byte[] 32
        [System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($random)
        [Convert]::ToBase64String($random) | Set-Content -LiteralPath $pw -Encoding ascii
        Invoke-Checked "$java/keytool$exe" @('-genkeypair','-keystore',$KeyStore,'-storetype','PKCS12','-storepass:file',$pw,'-alias',$Alias,'-keyalg','RSA','-keysize','3072','-validity','10000','-dname','CN=Songbook local test')
    }
    $keyArgs=@('--ks-pass',"file:$pw")
} else {
    if(!(Test-Path -LiteralPath $KeyStore)) {throw 'Pass a valid release keystore path'}
    $keyArgs=@()
    if ($env:ANDROID_KEYSTORE_PASSWORD) { $keyArgs=@('--ks-pass','env:ANDROID_KEYSTORE_PASSWORD') }
}
Invoke-Checked "$java/java$exe" (@('-jar',"$bt/lib/apksigner.jar",'sign','--ks',$KeyStore,'--ks-key-alias',$Alias)+$keyArgs+@('--out',$apk,"$build/aligned.apk"))
Invoke-Checked "$java/java$exe" @('-jar',"$bt/lib/apksigner.jar",'verify','--verbose',$apk)
Write-Output $apk
