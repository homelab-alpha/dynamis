# Testing cURL Commands for the Indevolt API

Replace `192.168.1.100` with the address of your battery. `python3 -m json.tool`
formats the answer.

## Read Values

`Indevolt.GetData` returns the values of the keys in `config`. The option
`--get` puts `config` in the URL, as the API expects.

```bash
curl \
  --get \
  --silent \
  --show-error \
  --header "content-type: application/json" \
  --header "connection: close" \
  --header "user-agent: Home Assistant RESTful integration" \
  --data-urlencode 'config={"t":[6000,6001,6002]}' \
  --max-time 2 \
  --url "http://192.168.1.100:8080/rpc/Indevolt.GetData" \
  | python3 -m json.tool
```

## Read the Device Configuration

`Sys.GetConfig` returns the configuration of the device, such as the model, the
serial number, and the firmware version. It needs no `config`.

```bash
curl \
  --silent \
  --show-error \
  --header "connection: close" \
  --max-time 2 \
  --url "http://192.168.1.100:8080/rpc/Sys.GetConfig" \
  | python3 -m json.tool
```
