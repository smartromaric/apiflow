import { resolveValue } from "./lib/json-resolver";

const context = {
    "get-medical-acts-9": {
        request: { url: "test", method: "GET", headers: {} },
        response: {
            success: true,
            data: {
                data: [{ id: "854e8ce7-718e-4c91-8c45-45ed950ba6cb" }]
            }
        },
        status: 200,
        duration: 100
    }
};

const staticVal = JSON.stringify({
    medicalActIds: [
        "{{get-medical-acts-9.response.data.data[0].id}}"
    ]
});

const result = resolveValue({ type: "static", value: staticVal }, context as any, {});
console.log(JSON.stringify(result, null, 2));
