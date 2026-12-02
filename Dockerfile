# CircleCI's architect/go-build supplies the platform binary.
FROM gsoci.azurecr.io/giantswarm/alpine:3.24.4

RUN apk add --no-cache ca-certificates

ARG TARGETOS
ARG TARGETARCH
COPY nancy-remediation-e2e-${TARGETOS}-${TARGETARCH} /nancy-remediation-e2e

USER 65532:65532

ENTRYPOINT ["/nancy-remediation-e2e"]
